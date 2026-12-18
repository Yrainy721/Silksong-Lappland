// Velocity-driven articulation for the default outfit. All values are in
// the solved Spine plane, +x forward and +y down, prior to Unity mirroring.
// Neither objects nor input, hitboxes, animation clocks or VFX are written.
using System;
using System.Collections.Generic;
using UnityEngine;
namespace Lappland.Live {
    internal sealed partial class MotionDynamics {
        const int Upper=1,Head=2,Far=4,Near=8,LeftLeg=16,RightLeg=32,Tail=64,
            BackHair=128,Coat=256,EarL=512,EarR=1024,HairTip=2048,TailTip=4096,Fringe=8192,ShinL=16384,ShinR=32768;
        const int Gait=1,Brake=2,Flight=3,Hit=4,Land=5,Slow=6,Burst=7;
        const float R=Mathf.Deg2Rad;
        readonly int[] mask;
        public readonly GroundTransfer ground;
        readonly EntryStride entry;
        readonly LandingTail tail=new LandingTail();
        float elapsed;
        bool accents=true;
        public bool Accents {
            get{return accents;}
            set{if(value!=accents){accents=value;Version++;}}
        }
        Transform2[] pose;
        int type,previousType,slot=-1,lastDirection,fromDir;
        bool carryRun,stopFromSprint;
        float time,lag,flow,vertical,flightClock,turnTime,keep,brake;
        float wind,sweep,stride,tilt,fling,curl,fold,twist,nod,shiver;
        float oldNeckX,oldNeckY,releaseX,releaseY;
        float gap,window;
        bool tracked,oldCore,smallJump;
        float returnTail,returnTime;
        int lastCrest;
        string clip;
        public int Version {get;private set;}
        public float Sign {get;private set;}
        public float CenterX {get;private set;}
        public float CenterY {get;private set;}
        public float Trail {get{return sweep;}}
        public int Direction {get{return lastDirection;}}
        public MotionDynamics(int[] parents,string[] names){
            ground=new GroundTransfer(parents.Length);
            entry=new EntryStride(parents);
            mask=new int[parents.Length];
            // The hilt bones are children of the hip, unlike the fingers.
            // Carry each blade with its corresponding arm as a rigid group.
            if(names.Length!=73||names[3]!="F_Hip"||names[5]!="F_Chest"||names[6]!="F_Head"||
               names[23]!="F_Weapon_A"||names[25]!="F_Weapon_B"||names[40]!="F_Tail"||parents[57]!=40||parents[58]!=57)
                throw new System.IO.InvalidDataException("Motion joints");
            for(int i=1;i<mask.Length;i++){
                int bits=mask[parents[i]];
                switch(names[i]){
                    case "F_Chest":bits|=Upper;break;
                    case "F_Head":bits|=Head;break;
                    case "F_L_Arm":case "F_Weapon_A":bits|=Upper|Far;break;
                    case "F_R_Arm":case "F_Weapon_B":bits|=Upper|Near;break;
                    case "F_L_Leg":bits|=LeftLeg;break;
                    case "F_R_Leg":bits|=RightLeg;break;
                    case "F_L_Calf":bits|=ShinL;break;
                    case "F_R_Calf":bits|=ShinR;break;
                    case "F_Tail":bits|=Tail;break;
                    case "bone26":bits|=TailTip;break;
                    case "F_B_Hair":bits|=BackHair;break;
                    case "bone29":bits|=HairTip;break;
                    case "F_L_Ear":bits|=EarL;break;
                    case "F_R_Ear":bits|=EarR;break;
                    case "F_R_Hair":case "F_L_Hair":bits|=Fringe;break;
                    case "F_L_Coat":case "F_R_Coat":bits|=Coat;break;
                }
                mask[i]=bits;
            }
            Reset();
        }
        public void Reset(){
            ground.Reset();entry.Reset();tail.Reset();ResetStrike();ResetArms();elapsed=0f;
            clip=null;tracked=oldCore=false;slot=-1;type=previousType=0;
            lastDirection=fromDir=0;carryRun=stopFromSprint=false;time=lag=flow=vertical=0;
            flightClock=turnTime=keep=brake=0;gap=window=0;
            lastCrest=-1;returnTime=returnTail=0;Sign=1;CenterX=CenterY=sweep=0;Version++;
        }
        static float D(float from,float to,float rate,float dt){
            return to+(from-to)*Mathf.Exp(-dt*rate);
        }
        static float Ease(float a){a=Mathf.Clamp01(a);return a*a*(3-2*a);}
        static bool Running(string s){
            return s=="Sprint"||s=="Sprint Lv2"||s=="Sprint Lv3"||s=="Land to Sprint";
        }
        static bool Pivot(string s){return s=="Turn"||s=="Sprint Turn"||s=="Turn Quick"||s=="TurnWalk"||s=="TurnToIdle";}
        static int Category(string s,int crest,int i){
            if(crest!=0)return Hit;
            if(Running(s)||s=="Run"||s=="Run Q"||s=="Idle To Run"||s=="Idle To Run Short"||
               s=="Land To Run"||s=="Slash To Run"||s=="Slash Land Run"||s=="Slide Fast")return Gait;
            if(Pivot(s)||s=="Skid End 1"||s=="Skid End 2"||s=="Sprint Skid To Run"||s=="Sprint To Run"||
               s=="Dash To Run"||s=="Dash To Idle"||s=="Run To Idle"||s=="Run To Idle C"||s=="Run To Walk")return Brake;
            if(s=="Airborne"||s=="Fall"||s=="Hop"||(s=="Double Jump"&&i>=8))return Flight;
            if(s=="Dash"||s=="Air Dash"||s=="Sprint Air"||s=="Sprint Air Loop"||s=="Sprint Air Short"||
               s=="Shuttlecock"||s=="Harpoon Dash")return Burst;
            if(s=="Land"||s=="Land Q"||s=="Hop Land"||s=="HardLand"||s=="HardLand Quick")return Land;
            if(ArmedRest.Matches(s)||s=="Idle"||s=="Walk"||s=="Walk Q"||s=="Idle Windy"||s=="Walk To Idle")return Slow;
            return 0;
        }
        static bool Ground(int cls){return cls==Gait||cls==Brake||cls==Slow||cls==Land;}
        static bool Core(int cls){return Ground(cls)||cls==Flight||cls==Burst;}
        // Only draw alternate hand positions while returning from a sprint.
        // During a quick reversal the normal turn unsheathes both swords
        // through the idle position, only to put them behind the body again.
        // Use the moving pivot and matching running phase instead. Do not
        // change tk2d, its footsteps, frame count, callback or attack clock.
        public Segment Travel(Dictionary<string,Slot[]> lib,string name,int i,int length,int crest,Segment src,ref float t){
            entry.Select(lib,length);
            if(crest!=0)return ground.Choose(lib,name,i,length,src,false,ref t);
            bool entering=clip!=name;
            if(entering){
                carryRun=keep>0f&&Ground(type)&&name!="TurnToIdle"&&(Pivot(name)||name=="Idle To Run"||name=="Idle To Run Short");
                stopFromSprint=keep>0f&&name=="Dash To Idle"&&(clip=="Skid End 1"||clip=="Skid End 2"||Running(clip));
            }
            if(stopFromSprint&&i==0)t=t*t*(1.6f-.6f*t);
            src=ground.Choose(lib,name,i,length,src,!carryRun,ref t);
            if(!carryRun)return src;
            Slot[] alternate;
            if(Pivot(name)&&name!="Sprint Turn"&&lib.TryGetValue("Sprint Turn",out alternate)&&alternate.Length==6){
                float at=3f+Mathf.Min(2f,(i+t)*2f/Mathf.Max(1,Mathf.Min(4,length)));
                int index=(int)at;t=at-index;
                return alternate[index].variants[0];
            }
            if((name=="Idle To Run"||name=="Idle To Run Short")&&lib.TryGetValue("Run",out alternate)&&
                alternate.Length==10&&length<=10)return alternate[i+10-length].variants[0];
            return src;
        }
        // Returns the scale correction for a turn that already occurred on
        // the actor. The source may contain a second baked turn of its own.
        public float Step(string name,int i,float t,int crest,int phase,Vector2 vel,float facing,float orientation,float dt){
            int dir=facing<0f?-1:1;
            if(tracked&&clip==name&&slot==i&&time==t&&fromDir==dir&&lastCrest==crest)return Sign;
            if(dt>.16f||dt<0f||float.IsNaN(dt)||float.IsInfinity(vel.x)||float.IsInfinity(vel.y)||
               float.IsNaN(vel.x)||float.IsNaN(vel.y)){Reset();vel=Vector2.zero;}
            dt=Mathf.Clamp(dt,0,.05f);elapsed=dt;
            bool sameCrest=lastCrest==crest;
            bool newClip=clip!=name||!sameCrest;
            lastCrest=crest;
            previousType=type;type=Category(name,crest,i);
            bool active=Core(type);
            bool sprint=Running(name),pivot=Pivot(name);
            bool reverse=fromDir!=0&&dir!=fromDir;
            if(sprint||(carryRun&&pivot)||name=="Skid End 1"||name=="Skid End 2"||name=="Sprint Skid To Run")keep=.265f;
            else keep=Ground(type)?Mathf.Max(0f,keep-dt):0f;
            bool chain=keep>0f&&Ground(type)&&Ground(previousType);
            if(reverse&&chain){
                turnTime=.125f;brake=1f;
            }
            // Follow the gameplay transform exactly once. Never carry the
            // drawn reflection into an attack or a normal turn from idle.
            int target=dir*(orientation<0f?-1:1);
            if(pivot&&(chain||ground.Pivoting))target=dir;
            turnTime=Mathf.Max(0f,turnTime-dt);
            Sign=target==dir*(orientation<0f?-1:1)?1f:-1f;
            bool crossed=lastDirection!=0&&lastDirection!=target;
            StepStrike(name,newClip,crossed,sameCrest,i+t,dt);
            entry.Step(crest==0?name:null,i+t,vel.x,dt,crossed,newClip);
            bool loop=name=="Run"||name=="Run Q"||name=="Walk"||name=="Walk Q";
            ground.Advance(newClip,crossed,dt,ground.Pivoting&&entry.Driving,loop&&Mathf.Abs(vel.x)>=.25f);
            StepArms(name,newClip,crossed,dt);
            float speed=Mathf.Clamp01(Mathf.Abs(vel.x)/18f);
            float y=Mathf.Clamp(vel.y/17f,-1f,1f);
            if(crossed&&chain){brake=1f;flow*=-.38f;lag*=-.28f;}
            else brake=D(brake,0f,19f,dt);
            float g=sprint?.92f:type==Gait?.53f:type==Burst?1f:type==Brake&&keep>0f?.39f:0f;
            float drive=type==Slow?0f:Mathf.Max(speed,g);
            if(!tracked){flow=lag=drive;vertical=y;}
            flow=D(flow,drive,32f,dt);lag=D(lag,flow,13f,dt);
            vertical=D(vertical,y,31f,dt);
            if(type==Flight){
                if(previousType!=Flight)flightClock=0f;
                else flightClock+=dt;
                smallJump=name=="Hop";
            }else flightClock=0f;
            // An interrupted slash hands off its trailing motion to the
            // next flight pose. Never displace a currently active attack.
            if(type==Flight&&previousType==Hit){
                returnTail=sweep;
                returnTime=.094f;
            }else returnTime=type==Flight?Mathf.Max(0f,returnTime-dt):0f;
            float k=i+t;
            float beat=(sprint?k*.78539816f:k*.62831853f);
            float pulse=Mathf.Cos(beat*2f+.25f),stridePhase=Mathf.Sin(beat+.45f);
            tilt=fling=curl=fold=twist=nod=shiver=stride=0f;
            wind=drive*6f;sweep=lag*8f;
            if(type==Gait||type==Burst){
                bool launch=name=="Idle To Run"||name=="Idle To Run Short"||name=="Land To Run";
                float engage=launch?Ease((k+.15f)/2.2f):1f;
                float kick=launch?Mathf.Sin(Mathf.Clamp01(k/4.5f)*Mathf.PI):0f;
                float pace=type==Burst?1f:sprint?.9f:.54f;
                tilt=engage*(pace*(9.4f+.9f*pulse)+4.8f*kick)+2.4f*brake;
                nod=-.51f*tilt-.8f*pulse*engage;
                if(carryRun){tilt+=5.8f*(1-Ease(k/3f));nod-=2f*(1-Ease(k/3f));}
                wind=engage*(5f*flow+7.4f*pace+1.8f*pulse);
                fling=-engage*(pace*3.2f+kick*6f);
                stride=engage*stridePhase*pace*3.2f;
                sweep=lag*10f+engage*(2.4f*Mathf.Sin(beat*2f-.85f)+5.5f*kick);
                shiver=2.2f*stridePhase;
            }else if(type==Brake||type==Land){
                float load=(name=="Skid End 1"?1f:name=="Skid End 2"?.84f:pivot?.64f:.36f);
                float recoil=type==Land?Mathf.Sin(Mathf.Clamp01((k+.25f)/3.4f)*Mathf.PI):0f;
                tilt=load*flow*4.5f+6f*brake+recoil*3.5f;nod=-.65f*tilt;
                wind=lag*9.2f-9f*brake-recoil*3.7f;
                sweep=lag*12.5f-12f*brake-recoil*6f;
                fling=-4f*brake;
            }else if(type==Flight){
                // Ease through zero vertical speed. A short hop and an edge
                // drop reach different points on the same continuous curve.
                float w=phase>=0?Ease((phase+t)/3f):1f;
                if(name=="Double Jump")w*=Ease((k-8f)/2.8f);
                if(smallJump)w*=.7f;
                float up=Mathf.Max(vertical,0f),down=Mathf.Max(-vertical,0f);
                float apex=1f-Mathf.Abs(vertical),p=flightClock*6.9f;
                float floatWave=Mathf.Sin(p)*Ease(flightClock*5.6f);
                tilt=w*(flow*10f+up*4.8f-down*3.2f+floatWave*1.8f);
                nod=w*(-2.6f*up+4.6f*down+1.8f*Mathf.Sin(p-.3f))-.48f*tilt;
                fold=w*(13f*up+8f*apex-9f*down+floatWave*7f);
                twist=w*(4f+11f*flow+6f*up+5.5f*floatWave);
                curl=w*(5.4f*up-7.3f*down+5.3f*Mathf.Sin(p-.6f));
                fling=w*(5f*up-7.5f*down-3.8f*flow+4.5f*floatWave);
                wind=w*(8f*flow+6f*down-6f*up+3.6f*floatWave);
                sweep=w*(8.5f*lag+8f*down-8f*up+6f*Mathf.Sin(p-.95f));
                shiver=w*(3.4f*up-5f*down+1.6f*floatWave);
                if(returnTime>0f)sweep=Mathf.Lerp(sweep,returnTail,Ease(returnTime/.094f));
            }else if(type==Hit){
                // Base head and accessory motion for all crests. Directional
                // beats are added to the solved pose in Apply below.
                float anticipation=1f-Ease(k/1.25f),cut=Ease((k-.2f)/1.7f)*(1f-Ease((k-2.1f)/3.6f));
                wind=8.4f*cut-2f*anticipation+2.8f*flow;sweep=8.1f*cut+3f*lag;
                nod=3.4f*cut-2.3f*anticipation;shiver=-3f*cut;
                if(name.IndexOf("Spin",StringComparison.Ordinal)>=0){wind*=.4f;sweep*=.45f;nod=0f;}
            }else if(type==Slow){
                wind=lag*8f;sweep=lag*9f;nod=-1.5f*brake;
            }else wind=sweep=0f;
            if(chain&&turnTime>0f){
                // First plant into the braking leg, then send the torso in
                // the new direction. No blending through a negative scale.
                float brace=Ease(turnTime/.125f);
                tilt-=19f*brace;nod+=6f*brace;fling+=5f*brace;
            }
            if(ground.Mixing||!active||!oldCore||(previousType==Hit&&type!=Flight))gap=window=0f;
            else if(newClip||crossed){
                window=gap=chain?.118f:type==Land?.074f:.080f;
            }else gap=Mathf.Max(0f,gap-dt);
            lastDirection=target;fromDir=dir;clip=name;slot=i;time=t;tracked=true;
            Version++;
            return Sign;
        }
        // The upper body follows the moving turn through the existing
        // shoulder, grip and blade blends. A stationary turn still uses idle.
        public Segment MovingTurn(Segment raw,ref float t){
            return ground.Pivoting&&entry.Driving?entry.Current(ref t):raw;
        }
        void Rotate(int group,int pivot,float degrees){
            if(Mathf.Abs(degrees)<.001f)return;
            Transform2 o=pose[pivot];float a=degrees*R,c=Mathf.Cos(a),s=Mathf.Sin(a);
            for(int j=3;j<pose.Length;j++){
                if((mask[j]&group)==0)continue;
                Transform2 q=pose[j];float x=q.x-o.x,y=q.y-o.y;
                q.x=o.x+x*c-y*s;q.y=o.y+y*c+x*s;
                float ca=q.c;q.c=ca*c-q.s*s;q.s=ca*s+q.s*c;
                pose[j]=q;
            }
        }
        // Inertialize the body, not the foot contacts. Arm attachments and
        // both weapons must receive the exact same correction as the chest.
        void Absorb(float dx,float dy){
            float slide=Mathf.Clamp01((Mathf.Abs(dx)-6f)/8f);
            for(int j=3;j<pose.Length;j++){
                float k=1f;
                if(Ground(type)){
                    if(j==20||j==36)k=0f;
                    else if(j==16||j==32)k=.21f;
                    else if(j==15||j==31||j==3||j==4||(mask[j]&Tail)!=0)k=.58f;
                }
                pose[j].x+=dx*Mathf.Lerp(k,.9f+.1f*k,slide);pose[j].y+=dy*k;
            }
        }
        void RestPose(){
            float k=slot+time;
            if(clip=="Roar To LookUp"){
                // Hold the guard through the lean, then follow the gaze.
                float brace=1f-Ease((k-3f)/3f);
                Rotate(Upper,5,-12f*brace);
                Rotate(Head,6,6f*brace);
                Rotate(Far,12,-4f*brace);
                Rotate(Near,28,3f*brace);
                return;
            }
            float load=clip=="Hurt To Idle"?1f-Ease(k/3f):
                clip=="Idle Hurt"||clip=="Idle Hurt Windy"?Ease((k+1f)/3f):1f;
            float lean=10f*load;
            Rotate(Upper,5,lean);
            Rotate(Head,6,clip.StartsWith("Hurt Look",StringComparison.Ordinal)?-lean*.65f:lean*.35f);
            // Rotate the shoulder, hand, grip and blade together. Keep both
            // points clear of the floor as the chest curls forward.
            Rotate(Far,12,-lean*1.25f);
            Rotate(Near,28,-lean*1.08f);
            for(int j=3;j<pose.Length;j++){
                if(j==20||j==36)continue;
                pose[j].y+=load*((j==16||j==32)?2.4f:5.3f);
            }
        }
        public void Apply(Transform2[] bones) {
            pose=bones;struck=false;
            if(type==0){
                entry.Reset();
                tail.Apply(pose,clip,elapsed,Version,false,false);
                oldCore=false;
                CenterX=(pose[6].x+32*pose[6].c)*lastDirection;
                CenterY=pose[6].y+32*pose[6].s;
                return;
            }
            if(Accents){
                Rotate(Upper,5,tilt);
                Rotate(Head,6,nod);
                Rotate(Far,12,fling+stride);
                Rotate(Near,28,fling-stride+curl);
                if(type==Flight){
                    Rotate(LeftLeg,15,-fold);
                    Rotate(RightLeg,31,twist);
                    Rotate(ShinL,16,fold*.54f+curl*.33f);
                    Rotate(ShinR,32,-twist*.5f+curl*.56f);
                }
                Rotate(BackHair,7,wind*.74f);
                Rotate(HairTip,60,sweep*.62f);
                Rotate(Fringe,6,wind*.16f);
                Rotate(EarL,18,-wind*.53f+shiver);
                Rotate(EarR,34,-wind*.44f-shiver*.66f);
                Rotate(Tail,40,sweep*.77f);
                Rotate(TailTip,57,sweep*.36f+shiver*.35f);
                Rotate(Coat,5,wind*.63f);
                if(type==Hit){
                    if(lastCrest==12)ReaperBeat(slot+time);
                    else if(lastCrest==2)WandererBeat(slot+time);
                    else CrestBeat(slot+time);
                }
            }
            if(ArmedRest.Matches(clip)&&type==Slow)RestPose();
            ground.Solve(pose,Accents);
            if(type==Hit)ReleaseStrike();
            Transform2 h=pose[6];
            float x=(h.x+32*h.c)*lastDirection,y=h.y+32*h.s;
            if(type==Hit){
                entry.Reset();tail.Reset();
                CenterX=oldNeckX=x;CenterY=oldNeckY=y;oldCore=true;
                return;
            }
            // Cache offsets once on a change; evaluate an easing curve from
            // that instant. No recursive low-pass of the actual animation.
            if(gap>0f&&oldCore){
                if(gap==window){
                    float spanX=openFlight?56f:38f,spanY=openFlight?22f:15f;
                    releaseX=Mathf.Clamp((oldNeckX-x)*lastDirection,-spanX,spanX);
                    releaseY=Mathf.Clamp(oldNeckY-y,-spanY,spanY);
                }
                float k=Ease(gap/window);
                float dx=k*releaseX,dy=k*releaseY;
                Absorb(dx,dy);x+=dx*lastDirection;y+=dy;
            }
            entry.Apply(pose,Ground(type));
            tail.Apply(pose,clip,elapsed,Version,type==Flight,Ground(type));
            // Apply the temporary waist offset after the landing spring.
            // It must not remain in the spring state after recovery ends.
            if(joinTime>0f&&Accents){
                ReleaseStrike();
                h=pose[6];x=(h.x+32*h.c)*lastDirection;y=h.y+32*h.s;
            }
            CenterX=oldNeckX=x;CenterY=oldNeckY=y;oldCore=true;
        }
    }
}
