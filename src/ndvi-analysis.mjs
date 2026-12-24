const MIN_CLUSTER = 4;
const median = (a) => { const s = [...a].sort((x,y) => x-y); return (s[(s.length-1)>>1]+s[s.length>>1])/2; };

export function assessNDVI({values, width, height, nodata, minX, maxY, dx, dy, toGPS, sampled = false}) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 ||
      values.length !== width * height || ![minX,maxY,dx,dy].every(Number.isFinite) || dx<=0 || dy<=0)
    throw new Error("Газрын зурагт хэмжээ эсвэл координат дутуу байна.");
  const valid = (v) => Number.isFinite(v) && v !== nodata && v >= -1 && v <= 1;
  const good = Array.from(values).filter(valid);
  const invalid = Array.from(values).filter(v=>Number.isFinite(v) && v!==nodata && !valid(v)).length;
  if (invalid) throw new Error("Утгууд −1…1 мужтай тохирохгүй байна. Өнгөт зураг биш, DJI Terra-ийн тоон NDVI давхаргыг сонгоно уу.");
  if (good.length < 16) throw new Error("Тооцоо хийхэд хүчинтэй NDVI хэмжилт хүрэлцэхгүй байна.");
  const center = median(good);
  const spread = median(good.map(v=>Math.abs(v-center)));
  const delta = Math.max(0.10,spread*2.5);
  const low = new Uint8Array(values.length);
  const zones = [];
  const cellHa = (dx*dy)/10000;
  for (let i=0;i<values.length;i++) if (valid(values[i]) && values[i] <= center-delta) low[i]=1;
  for (let i=0;i<low.length;i++) {
    if(low[i]!==1) continue;
    const cells=[i]; low[i]=2;
    let total = 0, qx=0, qy=0;
    for (let j=0;j<cells.length;j++) {
      const at=cells[j], x=at%width, y=(at/width)|0;
      total+=values[at]; qx+=x; qy+=y;
      for(const n of [x ? at-1 : -1, x+1<width ? at+1 : -1, y ? at-width : -1, y+1<height ? at+width : -1]){
        if(n>=0 && low[n]===1){low[n]=2; cells.push(n);}
      }
    }
    if(cells.length<MIN_CLUSTER) continue;
    qx/=cells.length; qy/=cells.length;
    let pick=cells[0], best=Infinity;
    for(const at of cells){const d=(at%width-qx)**2+(((at/width)|0)-qy)**2;if(d<best){best=d;pick=at;}}
    const x=(pick%width)+0.5, y=((pick/width)|0)+0.5;
    const [lng,lat]=toGPS(minX+x*dx,maxY-y*dy);
    zones.push({cells, x,y,lat,lng,ha:cells.length*cellHa,mean:total/cells.length});
  }
  zones.sort((a,b)=>b.ha*(center-b.mean)-a.ha*(center-a.mean));
  zones.forEach((z,i)=>{z.id=i+1;z.gap=center-z.mean;});
  return {values: Float32Array.from(values,v=>valid(v)?v:NaN), width,height,sampled,center,threshold:center-delta,
    zones, validHa:good.length*cellHa, checkHa:zones.reduce((s,z)=>s+z.ha,0), missingShare:1-good.length/values.length};
}

export async function loadNDVI(file) {
  if (!/\.tiff?$/i.test(file.name)) throw new Error("Нэг сувагтай тоон NDVI GeoTIFF (.tif/.tiff) сонгоно уу.");
  if (!file.size || file.size > 180*1024*1024) throw new Error("180 МБ-аас бага GeoTIFF оруулна уу. Том зургийг нэг талбайгаар тайрна.");
  const [{fromBlob},{default:proj4}] = await Promise.all([import('geotiff'),import('proj4')]);
  const tif = await fromBlob(file);
  try {
    const image = await tif.getImage();
    const w=image.getWidth(),h=image.getHeight(), keys=image.getGeoKeys()||{};
    const code=keys.ProjectedCSTypeGeoKey;
    const north=code>=32601&&code<=32660, south=code>=32701&&code<=32760;
    if(!north&&!south) throw new Error("Координатын систем WGS 84 / UTM байх ёстой. DJI Terra эсвэл QGIS-ээс UTM GeoTIFF-ээр экспортлоно уу.");
    const d=image.fileDirectory;
    if(image.getSamplesPerPixel()!==1 || [2,3,6].includes(d.PhotometricInterpretation))
      throw new Error("RGB эсвэл өнгөт индекс биш, нэг сувагтай тоон NDVI зураг оруулна уу.");
    if(d.ModelTransformation || !d.ModelPixelScale || !d.ModelTiepoint || keys.GTRasterTypeGeoKey===2)
      throw new Error("Энэ хувилбарт хойш чиглүүлсэн, пикселийн талбайтай UTM зураг шаардлагатай.");
    const [x0,y0,x1,y1]=image.getBoundingBox(), factor=Math.min(1,360/Math.max(w,h));
    const width=Math.max(1,Math.round(w*factor)),height=Math.max(1,Math.round(h*factor));
    let layer=image;
    if(w*h>12_000_000){
      for(let n=1;n<await tif.getImageCount();n++){
        const next=await tif.getImage(n), nw=next.getWidth(), nh=next.getHeight();
        if((next.fileDirectory.NewSubfileType&1)===1 && (next.fileDirectory.NewSubfileType&4)===0
          && next.getSamplesPerPixel()===1 && nw*nh<=12_000_000 && nw>=width && nh>=height
          && Math.abs(nw/nh-w/h)<0.03){layer=next;break;}
      }
      if(layer===image) throw new Error("Зураг өндөр нягтралтай байна. Талбайгаа тайрч, 12 сая пикселээс бага болгох эсвэл багасгасан давхаргатай GeoTIFF экспортлоно уу.");
    }
    const values=await layer.readRasters({samples:[0],interleave:true,width,height,resampleMethod:'nearest'});
    const transform=proj4('+proj=utm +zone='+code%100+(south?' +south':'')+' +datum=WGS84 +units=m +no_defs','EPSG:4326');
    const toGPS=(x,y)=>transform.forward([x,y]);
    return assessNDVI({values,width,height,nodata:image.getGDALNoData(),minX:x0,maxY:y1,
      dx:(x1-x0)/width,dy:(y1-y0)/height,toGPS,sampled:factor<1});
  } finally { await tif.close(); }
}

export function exampleNDVI() {
  const width=96,height=64;
  const values=Float32Array.from({length:width*height},(_,i)=>{
    const x=i%width,y=i/width|0;
    if(x<2 || y<2 || (x>80&&y<15&&(x-80)*0.7+y<15))return NaN;
    const base=.68+.035*Math.sin(x*.16+y*.09)+.018*Math.cos(y*.65);
    return base-.34*Math.exp(-((x-23)**2/96+(y-25)**2/42))-.31*Math.exp(-((x-66)**2/170+(y-40)**2/30));
  });
  return assessNDVI({values,width,height,minX:0,maxY:640,dx:10,dy:10,toGPS:()=>[NaN,NaN]});
}
