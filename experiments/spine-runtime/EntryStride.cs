// Let grounded feet start on the first moving tick. The upper body still
// uses GroundTransfer's grip, turn and stop transitions. Never change the
// game's animation clock, speed, input, facing or footstep events.
using System.Collections.Generic;
using UnityEngine;
namespace Lappland.Live {
    internal sealed class EntryStride {
        static readonly int[] chain={0,1,2,3,4,15,16,20,31,32,36};
        static readonly int[] legs={15,16,20,31,32,36};
        readonly int[] parents;
        readonly Transform2[] sample,last,start;
        readonly Vector2[] origin=new Vector2[6];
        Dictionary<string,Slot[]> library;
        Slot[] cycle;
        int length;
        bool saved,moving,driving,planted,walk,blendFromPose;
        public bool Driving {get{return driving;}}
        float phase,age,travel,clipAge;
        public EntryStride(int[] hierarchy){
            parents=hierarchy;
            sample=new Transform2[parents.Length];
            last=new Transform2[parents.Length];
            start=new Transform2[parents.Length];
        }
        public void Reset(){
            moving=driving=saved=blendFromPose=false;
            cycle=null;
        }
        public void Select(Dictionary<string,Slot[]> bank,int frames){
            if(bank!=library)Reset();
            library=bank;length=frames;
        }
        public Segment Current(ref float t){
            int i=(int)phase;
            t=phase-i;
            return cycle[i].variants[0];
        }
        static float Ease(float x){
            x=Mathf.Clamp01(x);return x*x*(3f-2f*x);
        }
        void Read(float frame){
            int index=(int)frame;
            var seg=cycle[index].variants[0];
            for(int j=0;j<chain.Length;j++){
                int k=chain[j];
                seg.Resolve(k,frame-index,parents,sample);
            }
        }
        // An interrupted run can leave either foot in front. Match the
        // displayed pair together, including the height of the swing foot.
        float Closest(){
            float best=float.MaxValue,result=3f;
            for(int j=0;j<cycle.Length*2;j++){
                float at=j*.5f;
                Read(at);
                float cost=0f;
                for(int b=20;b<=36;b+=16){
                    float x=sample[b].x-last[b].x,y=sample[b].y-last[b].y;
                    cost+=x*x+y*y;
                }
                if(cost<best){best=cost;result=at;}
            }
            return result;
        }
        // Called once per new animator sample. Re-rendering the same clock
        // (including a pause or hit stop) must leave the pose unchanged.
        public void Step(string name,float key,float vx,float dt,bool flipped,bool changed){
            clipAge=changed?0f:clipAge+dt;
            bool turn=name=="Turn"||name=="Turn Quick"||name=="TurnWalk"||name=="TurnToIdle";
            bool intro=name=="Idle To Run"||name=="Idle To Run Short";
            bool loop=name=="Run"||name=="Run Q"||name=="Walk"||name=="Walk Q";
            float speed=Mathf.Abs(vx);
            if(!(turn||intro||loop)||speed<.25f||dt<=0f){
                driving=moving=false;
                return;
            }
            bool slow=name=="TurnWalk"||name=="Walk"||name=="Walk Q";
            bool begin=!moving||slow!=walk||(!driving&&(flipped||turn||(changed&&intro)));
            if(begin){
                bool enter=turn||intro||flipped||(!moving&&saved);
                walk=slow;moving=true;
                driving=enter&&library!=null&&library.TryGetValue(walk?"Walk":"Run",out cycle)&&cycle.Length>=9;
                if(!driving)return;
                // Freeze the source validity for this whole transition. Apply()
                // saves the first running pose, but that does not retroactively
                // make the pre-attack foot positions a valid starting sample.
                blendFromPose=saved;
                if(blendFromPose)for(int j=0;j<legs.Length;j++)start[legs[j]]=last[legs[j]];
                planted=saved&&start[20].x>12f&&start[20].y>76f&&start[36].y>75f;
                phase=planted||!saved?3f:Closest();
                if(saved&&!planted){
                    Read(phase);
                    for(int j=0;j<legs.Length;j++){
                        var u=sample[legs[j]];
                        origin[j]=new Vector2(u.x,u.y);
                    }
                }
                age=travel=0f;
            }
            if(!driving)return;
            // The lead foot sweeps ~19 (running) or ~8.5 (walking) rig
            // pixels per key while in contact. After push-off, converge
            // forward to the authored cycle without a second startup blend.
            float dx=Mathf.Min(speed,12f)*dt*64f;
            travel+=dx;
            age+=dt;
            float rate=Mathf.Clamp(speed/(walk?5f:8.25f),.48f,1.5f);
            float cadence=15f*rate;
            float push=planted?1f-Ease((travel-(walk?20f:38f))/(walk?16f:24f)):0f;
            float delta=Mathf.Lerp(cadence*dt,Mathf.Min(dx/(walk?8.5f:19f),38f*dt),push);
            float n=cycle.Length;
            phase=Mathf.Repeat(phase+delta,n);
            if(!turn&&push==0f&&age>.065f){
                float target=Mathf.Repeat(key+(intro?n-length:0f),n);
                float gap=Mathf.Repeat(target-phase,n);
                if(gap>n-.65f)gap-=n;
                float correction=Mathf.Clamp(gap,-4f*dt,Mathf.Min(11f,30f-cadence)*dt);
                phase=Mathf.Repeat(phase+correction,n);
                if(gap==correction&&clipAge>.16f)driving=false;
            }
        }
        public void Apply(Transform2[] pose,bool grounded){
            if(!grounded){Reset();return;}
            if(driving){
                Read(phase);
                float mix=blendFromPose?Ease(age/(walk?.078f:.065f)):1f;
                for(int j=0;j<legs.Length;j++){
                    int k=legs[j],root=j<3?15:31;
                    var t=sample[k];
                    // Join the thigh to the current pelvis and keep the sole
                    // at the cycle's floor height while the torso turns.
                    float parent=k==root?1f:k==root+1?.48f:0f;
                    t.x+=parent*(pose[root].x-sample[root].x);
                    t.y+=parent*(pose[root].y-sample[root].y);
                    if(mix<1f){
                        var from=start[k];
                        // A leg already in flight keeps its displacement
                        // from the closest key while the pose offset decays.
                        if(!planted&&k!=root){
                            from.x+=sample[k].x-origin[j].x;
                            from.y+=sample[k].y-origin[j].y;
                        }
                        GroundTransfer.Mix(ref t,from,mix);
                    }
                    pose[k]=t;
                }
                if(planted){
                    float lockWeight=1f-Ease((travel-(walk?18f:32f))/(walk?15f:22f));
                    float fix=(start[20].x-travel-pose[20].x)*lockWeight;
                    pose[20].x+=fix;
                    pose[16].x+=fix*.46f;
                }
            }
            for(int j=0;j<legs.Length;j++)last[legs[j]]=pose[legs[j]];
            saved=true;
        }
    }
}
