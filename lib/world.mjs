import {createSpace} from './spaces.mjs';
import {assetById} from './assets.mjs';
const shapes=new Set(['sphere','box','torus','icosahedron','cone','cylinder']);
const vector=v=>Array.isArray(v)&&v.length===3&&v.every(n=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<=1000);
const idok=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(v);
export function initialWorld(){return {revision:0,objects:[],agent:{position:[0,2.1,0]},messages:[]}}
export function applyCommand(state,cmd){
 if(!cmd||typeof cmd!=='object'||cmd.revision!==state.revision)throw Error('Revision conflict');
 const s=structuredClone(state);
 switch(cmd.type){
 case 'create':{
 const o=cmd.object;
 if(!o||!idok(o.id)||!shapes.has(o.shape)||!vector(o.position)||!vector(o.scale)||o.scale.some(n=>n<=0||n>50)||!/^#[0-9a-f]{6}$/i.test(o.color)||s.objects.some(x=>x.id===o.id)||s.objects.length>=1200)throw Error('Invalid object');
 s.objects.push({id:o.id,shape:o.shape,position:o.position,scale:o.scale,color:o.color});break;}
 case 'batch':{if(!Array.isArray(cmd.commands)||!cmd.commands.length||cmd.commands.length>100||cmd.commands.some(x=>!x||!['create','move','style','remove'].includes(x.type)))throw Error('Invalid batch');let next=s;for(const sub of cmd.commands)next=applyCommand(next,{...sub,revision:next.revision});next.revision=state.revision+1;return next;}
 case 'style':{const o=s.objects.find(x=>x.id===cmd.id);if(!o)throw Error('Unknown object');const p=cmd.properties;if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).some(k=>!['color','scale','rotation','spin','solid','reaction','link'].includes(k)))throw Error('Invalid properties');if('color'in p&&!/^#[0-9a-f]{6}$/i.test(p.color))throw Error('Invalid color');if('scale'in p&&(!vector(p.scale)||p.scale.some(n=>n<=0||n>50)))throw Error('Invalid scale');if('rotation'in p&&!vector(p.rotation))throw Error('Invalid rotation');if('spin'in p&&(!vector(p.spin)||p.spin.some(n=>Math.abs(n)>10)))throw Error('Invalid spin');if('solid'in p&&typeof p.solid!=='boolean')throw Error('Invalid solid flag');if('reaction'in p&&p.reaction!==null){const q=p.reaction;if(!q||typeof q!=='object'||!['near','interact'].includes(q.trigger)||!['pulse','glow'].includes(q.effect)||typeof q.radius!=='number'||!Number.isFinite(q.radius)||q.radius<.5||q.radius>10||Object.keys(q).some(k=>!['trigger','effect','radius'].includes(k)))throw Error('Invalid reaction');}if('link'in p&&p.link!==null){const l=p.link;if(!l||!idok(l.target)||l.target===o.id||!s.objects.some(x=>x.id===l.target)||!['pulse','glow'].includes(l.effect)||typeof l.duration!=='number'||!Number.isFinite(l.duration)||l.duration<.2||l.duration>30||Object.keys(l).some(k=>!['target','effect','duration'].includes(k)))throw Error('Invalid link');}Object.assign(o,p);break;}
 case 'move':{const o=s.objects.find(x=>x.id===cmd.id);if(!o||!vector(cmd.position))throw Error('Invalid move');o.position=cmd.position;break;}
 case 'remove':{const i=s.objects.findIndex(x=>x.id===cmd.id);if(i<0)throw Error('Unknown object');s.objects.splice(i,1);for(const o of s.objects)if(o.link?.target===cmd.id)delete o.link;break;}
 case 'create_space':{
 createSpace(s,{key:cmd.key,name:cmd.name,description:cmd.description,kind:cmd.kind,recordIds:cmd.recordIds||[]});break;}
 case 'building_update':{
 const o=s.objects.find(x=>x.id===cmd.id);
 if(!o||!(/^mp-(setka|body|retail|future)-lintel$/.test(o.id)||(/^mp-(restaurant|space[a-z0-9]{1,24})-lintel$/.test(o.id)&&o.spaceType)))throw Error('Unknown building');
 if(!('name'in cmd)&&!('style'in cmd))throw Error('No changes');
 if('name'in cmd){if(typeof cmd.name!=='string'||!cmd.name.trim()||cmd.name.trim().length>64||/[\x00-\x1f]/.test(cmd.name))throw Error('Invalid building name');o.label=cmd.name.trim();}
 if('style'in cmd){if(!['glass','wood','stone','sci-fi','brick','gallery','bistro'].includes(cmd.style))throw Error('Invalid building style');o.buildingStyle=cmd.style;}
 break;}
 case 'appearance':{
 const o=s.objects.find(x=>x.id===cmd.id);
 if(!o||!o.assetType)throw Error('Object has no model category');
 const a=cmd.assetId===null?null:assetById(cmd.assetId);
 if(cmd.assetId!==null&&(!a||a.type!==o.assetType))throw Error('Wrong asset category');
 o.assetId=a?a.id:null;break;}
 case 'memory_note':{
 const records=s.knowledge?.records;
 if(!idok(cmd.id)||!records||!Object.hasOwn(records,cmd.id)||typeof cmd.text!=='string'||!cmd.text.trim()||cmd.text.length>8000)throw Error('Invalid memory note');
 const record=records[cmd.id];if(!Array.isArray(record.notes))record.notes=[];
 if(record.notes.length>=100)throw Error('Note limit reached');
 if(!idok(cmd.noteId))throw Error('Invalid note id');
 if(record.notes.some(n=>n.id===cmd.noteId))throw Error('Duplicate note');
 record.notes.push({id:cmd.noteId,text:cmd.text.trim(),at:new Date().toISOString(),author:'user'});
 record.updated=new Date().toISOString().slice(0,10);
 break;}
 case 'agent_move':if(!vector(cmd.position))throw Error('Invalid position');s.agent.position=cmd.position;break;
 case 'player_speak':if(typeof cmd.text!=='string'||!cmd.text.trim()||cmd.text.length>2000||!vector(cmd.position))throw Error('Invalid player message');s.player={position:cmd.position};s.messages.push({role:'player',text:cmd.text,at:Date.now()});s.messages=s.messages.slice(-100);break;
 case 'speak':if(typeof cmd.text!=='string'||!cmd.text.trim()||cmd.text.length>2000)throw Error('Invalid message');s.messages.push({role:'agent',text:cmd.text,at:Date.now()});s.messages=s.messages.slice(-100);break;
 default:throw Error('Unknown command');
 }
 s.revision++;return s;
}
