import {assetById} from './assets.mjs';
export const SPACE_TYPES={
 restaurant:{name:'Ресторан / кондитерская',style:'bistro',zones:['Обеденный зал','Кофейный бар','Кухня','Витрина','Рецепты'],words:/ресторан|рецепт|кулинар|кондитер|кафе|выпеч|готов|десерт|restaurant|bakery|cafe|recipe/i},
 laboratory:{name:'Лаборатория',style:'sci-fi',zones:['Рабочая станция','Эксперименты','Документы'],words:/лабора|исследован|науч|нейро|lab|research/i},
 studio:{name:'Студия движения',style:'wood',zones:['Свободная зона','Рабочее место','Материалы'],words:/движен|тренир|body|спорт|студи/i},
 showroom:{name:'Шоурум',style:'glass',zones:['Витрина','Демонстрация','Консультации'],words:/ритейл|магазин|продаж|шоурум|retail|shop/i},
 archive:{name:'Библиотека / архив',style:'stone',zones:['Стеллажи','Читальный зал','Терминал'],words:/архив|книг|библиотек|документ|archive/i},
 home:{name:'Дом',style:'wood',zones:['Гостиная','Столовая','Рабочий уголок'],words:/дом|гостин|home|house/i},
 gallery:{name:'Галерея',style:'gallery',zones:['Экспозиция','Просмотр','Материалы'],words:/галере|выстав|искусств|gallery/i},
 office:{name:'Офис',style:'glass',zones:['Рабочие места','Переговоры','Документы'],words:/офис|бизнес|команд|office/i}
};
export function inferSpace(text){return Object.entries(SPACE_TYPES).find(([,t])=>t.words.test(text))?.[0]||'office'}
export function createSpace(state,{key,name,description='',kind='auto',recordIds=[],position=null}){
 if(typeof key!=='string'||!/^space[a-z0-9]{1,24}$|^restaurant$/.test(key)||state.objects.some(o=>o.id.startsWith('mp-'+key+'-')))throw Error('Invalid or duplicate space');
 if(typeof name!=='string'||!name.trim()||name.trim().length>64||typeof description!=='string'||description.length>1000)throw Error('Invalid name or description');
 const type=kind==='auto'?inferSpace(name+' '+description):kind;if(!Object.hasOwn(SPACE_TYPES,type))throw Error('Unknown space type');
 if(!Array.isArray(recordIds)||recordIds.length>12||recordIds.some(id=>!Object.hasOwn(state.knowledge?.records||{},id)))throw Error('Unknown material');
 const spec=SPACE_TYPES[type],occupied=state.objects;let p=position;
 const free=([x,z])=>Number.isFinite(x)&&Number.isFinite(z)&&Math.abs(x)<130&&Math.abs(z)<130&&!occupied.some(o=>Math.abs(o.position[0]-x)<8+o.scale[0]/2&&Math.abs(o.position[2]-z)<8+o.scale[2]/2);
 if(p&&!free(p))throw Error('Site occupied');
 if(!p){const sites=[[-60,-104],[-34,-104],[-86,-104],[-20,-78],[-20,-54],[-100,-62],[-100,-86],[-20,-104],[-112,-104],[-20,-28]];p=sites.find(free);if(!p)throw Error('No available plot')}
 const [x,z]=p,objects=[],prefix='mp-'+key+'-',anchor=prefix+'lintel';
 const box=(id,dx,y,dz,scale,extra={})=>{const o={id:prefix+id,shape:'box',position:[x+dx,y,z+dz],scale,color:'#a49b8d',...extra};objects.push(o);return o};
 const item=(id,asset,dx,dz,size,label,extra={})=>{const a=assetById(asset);if(!a)throw Error('Missing asset '+asset);const {base=0,rotation=0,...rest}=extra;return box(id,dx,.26+base+size[1]/2,dz,size,{assetType:a.type,assetId:asset,visualSize:size,visualBase:base,label,rotation:[0,rotation,0],solid:base===0&&!['lamp','facade'].includes(a.type),...rest})};
 box('floor',0,.13,0,[12,.26,11]);box('back',0,2.3,-5.4,[12,4.6,.25],{solid:true});for(const sign of [-1,1]){box(sign<0?'left':'right',sign*5.9,2.3,0,[.25,4.6,11],{solid:true});box('facade'+sign,sign*4.2,1.8,5.4,[3.4,3.6,.25],{solid:true})}
 box('lintel',0,4.2,5.4,[12,.8,.5],{label:name.trim(),buildingStyle:spec.style,spaceType:type,spaceDescription:description,spaceZones:spec.zones,recordIds:[...new Set(recordIds)]});
 box('canopy',0,4.65,0,[12,.25,11]);box('info-stand',3.9,.86,6.85,[1.35,1.72,.42],{solid:true,buildingId:anchor,label:''});
 box('path',0,.045,8.1,[2.6,.09,5],{color:'#a9a295'});
 if(type==='restaurant'){
 for(const side of [-1,1]){item('front-'+(side<0?'left':'right'),'cafe-awning',side*4.0,5.76,[4.05,3.55,1.7],'Фасад ресторана',{solid:false,visualHide:[prefix+'facade'+side]});}
 for(const [i,dx,dz] of [[0,-3.5,2.6],[1,3.5,2.6],[2,-3.5,.15],[3,3.5,.15]]){
 item('table'+i,'cafe-table',dx,dz,[.86,.81,.86],'Стол дегустации',{zone:'Обеденный зал',recordId:recordIds[i]||null});for(const [j,s] of [[0,-1],[1,1]])item('chair'+i+'-'+j,'cafe-chair',dx+s*.85,dz,[.50,1.0,.53],'Стул',{zone:'Обеденный зал',rotation:s*Math.PI/2});}
 item('bar','cafe-bar',-3.35,-3.15,[4.5,2.25,2.65],'Кофейный бар',{zone:'Кофейный бар',recordId:recordIds[2]||null});
 item('kitchen','cafe-kitchen',3.0,-3.55,[4.8,2.5,3.1],'Профессиональная кухня',{zone:'Кухня',recordId:recordIds[0]||null});
 item('oven','cafe-oven',4.9,-.95,[.85,1.6,.92],'Печь · выпечка',{zone:'Кухня',recordId:recordIds[0]||null});
 item('display','cafe-display',-5.05,-.5,[.75,1.7,.75],'Десертная витрина',{zone:'Витрина',recordId:recordIds[1]||null});
 item('bread','cafe-bread',-5.05,-4.4,[1.1,2.1,.65],'Хлебная полка',{zone:'Витрина',solid:false});
 for(const [j,dx] of [[0,-5.1],[1,5.1]])item('plant'+j,'ph-potted_plant_01',dx,4.1,[.65,1.2,.65],'Растение',{zone:'Обеденный зал',solid:false});
 }else{
 const types={laboratory:['ph-metal_office_desk','ph-steel_frame_shelves_01','ph-classic_laptop'],studio:['ph-wooden_table_02','ph-steel_frame_shelves_02','k-screen'],showroom:['ph-dining_table','cafe-display','ph-wooden_display_shelves_01'],archive:['ph-wooden_table_02','ph-wooden_bookshelf_worn','ph-binder_notebook'],home:['ph-round_wooden_table_02','ph-sofa_03','ph-potted_plant_01'],gallery:['ph-industrial_coffee_table','ph-wooden_display_shelves_01','ph-potted_plant_02'],office:['ph-metal_office_desk','ph-steel_frame_shelves_03','ph-classic_laptop']};
 const [desk,shelf,third]=types[type];item('desk',desk,-3,-1,[2.2,1.0,1.3],spec.zones[0],{zone:spec.zones[0],recordId:recordIds[0]||null});item('shelf',shelf,4.5,-3.5,[1.5,2.5,.85],spec.zones[1],{zone:spec.zones[1],recordId:recordIds[1]||null});const tabletop=['computer','book','keyboard','coffee'].includes(assetById(third).type);item('third',third,tabletop?-3:3.7,tabletop?-1:1.5,tabletop?[1.0,.7,.65]:[1.45,2.0,.8],spec.zones[2],{...(tabletop?{base:1.0,supportId:prefix+'desk',solid:false}:{}),zone:spec.zones[2],recordId:recordIds[2]||null});item('chair','ph-modern_arm_chair_01',-3,1,[.9,1.1,.9],'Кресло');item('plant','ph-potted_plant_01',5,4,[.75,1.3,.75],'Растение',{solid:false});
 }
 if(occupied.length+objects.length>1200)throw Error('World object limit');state.objects.push(...objects);return {id:anchor,type,objects:objects.length,position:p,zones:spec.zones};
}
