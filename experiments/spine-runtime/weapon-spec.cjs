'use strict';
// Group IDs are local to the motion bank. Alternate hitboxes use the
// same equipped game root and body library as the corresponding crest.
const groups={6:'Toolmaster',7:'Witch',8:'Seafarer',9:'Toolmaster',10:'Toolmaster',11:'Witch'};
const names={6:'Drill Lance',7:'Whip',8:'Seafarer'};
const modes={6:'Architect',7:'Witch',8:'Seafarer',9:'Charged dash',10:'Legacy drill',11:'Legacy lash'};
const refs=['','NormalSlashObject','AlternateSlashObject','UpSlashObject','DownSlashObject',
 'AltDownSlashObject','WallSlashObject','DashStab','DashStabAlt','ChargeSlash','RecoilStab',
 'Spin','Spin','DownNew','DownPower','DashPower','Revenge'];
function reference(id,route){
 if((id===7||id===11)&&(route===7||route===8))return route===7?'Dash1':'Dash2';
 if(id===8&&route===4)return 'Downstab';
 return refs[route];
}
function support(p,axis=0,sign=1,j=0){
 const points=p.poly[0]||p.parts[j].poly[0];
 return points.reduce((a,b)=>sign*a[axis]>sign*b[axis]?a:b);
}
module.exports={groups,modes,names,reference,support};
