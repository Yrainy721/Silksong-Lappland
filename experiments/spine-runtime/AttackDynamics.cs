// Local pose accents for attacks. Sample the body clock, never the renderer
// frame count. Keeping both hands fixed also leaves the downstream weapon
// projections free to follow the live effect/needle independently of the body.
using UnityEngine;
namespace Lappland.Live {
    internal sealed partial class MotionDynamics {
        public bool AirStrike;

        // If a swing is cut short, the arms and the next action take over
        // immediately. Bleed off just the torso displacement. Never carry
        // a previous facing, crest or paused time into a new strike.
        bool struck,joinStart,openFlight,reverseExit;
        float joinTime,joinSpan,joinKey,joinX,joinY;
        void ResetStrike(){
            struck=joinStart=openFlight=false;
            joinSpan=joinTime=0f;
        }
        void StepStrike(string next,bool changed,bool crossed,bool sameCrest,float key,float dt){
            openFlight=false;
            bool turning=crossed&&changed&&struck&&previousType==Hit&&Ground(type);
            if(!Accents||(crossed&&!turning)){ResetStrike();return;}
            if(changed){
                reverseExit=turning;
                bool exit=struck&&previousType==Hit;
                openFlight=exit&&type==Flight;
                joinStart=exit&&(Ground(type)||type==Burst||(sameCrest&&type==Hit));
                joinSpan=joinTime=joinStart?(type==Hit?ComboSpan(next):.096f):0f;
                joinKey=key;
            }else if(joinTime>0f){
                joinTime=type==Hit?Mathf.Clamp(joinSpan-(key-joinKey),0f,joinTime):
                    Mathf.Max(0f,joinTime-dt);
            }
        }
        void ReleaseStrike(){
            if(joinTime<=0f||!Accents)return;
            if(type==Hit&&!struck){joinTime=0f;return;}
            Transform2 h=pose[6],w=pose[4];
            if(joinStart){
                joinStart=false;
                float x=oldNeckX*lastDirection-(h.x+32f*h.c);
                float y=oldNeckY-(h.y+32f*h.s);
                float maxX=type==Hit?22f:reverseExit?15f:35f,maxY=type==Hit?8.5f:14f;
                joinX=Mathf.Clamp(x*.98f,-maxX,maxX);
                joinY=Mathf.Clamp(y*.91f,-maxY,maxY);
            }
            float t=Ease(joinTime/joinSpan);
            float travel=t*joinX,lean=travel*(type==Hit?.58f:.7f),aim=travel*.3f;
            // Account for the displacement the two rotations already give
            // the eye line. Only the small residual reaches the pelvis.
            float a=lean*R,b=aim*R;
            float c=Mathf.Cos(a)-1f,s=Mathf.Sin(a),u=Mathf.Cos(b)-1f,v=Mathf.Sin(b);
            float x0=h.x-w.x,y0=h.y-w.y;
            float dx=travel-(x0*c-y0*s+32f*(h.c*u-h.s*v));
            float dy=t*joinY-(y0*c+x0*s+32f*(h.s*u+h.c*v));
            float capX=type==Hit?7.5f:10f,capY=type==Hit?6f:10.5f;
            TiltStrike(Mathf.Clamp(dx,-capX,capX),Mathf.Clamp(dy,-capY,capY),lean,aim);
        }

        // Absolute key positions in the particular clip, including subframes.
        // A negative start means that the very first pose is already striking.
        static float Pulse(float k,float start,float peak,float end){
            if(k<=start||k>=end)return 0f;
            return k<peak?Ease((k-start)/(peak-start)):Ease((end-k)/(end-peak));
        }
        void ReaperBeat(float k){
            float load,drive,wake;
            switch(clip){
                // The two normals use different hands. One comes down from
                // the raised guard, the other crosses the waist and rises.
                case "SlashAlt":
                    load=Pulse(k,-.35f,1f,2.12f);
                    drive=Pulse(k,1.16f,2.76f,5.48f);
                    wake=Pulse(k,1.88f,3.54f,6f);
                    Strike(4.4f*drive-2.6f*load,2.65f*drive+1.2f*load,
                        9.6f*drive-5.2f*load,3.6f*drive-1.8f*load,9f*wake-4f*load);
                    break;
                case "Slash":
                    load=Pulse(k,-.32f,.94f,2.04f);
                    drive=Pulse(k,1.14f,2.49f,5.8f);
                    wake=Pulse(k,1.72f,3.18f,6f);
                    Strike(5.1f*drive-2f*load,3f*load-.9f*drive,
                        8.7f*drive-4.2f*load,2.3f*drive-1.4f*load,11f*wake-3f*load);
                    break;
                case "UpSlash":
                    // The light starts *behind* the player. Plant into the
                    // low guard, open the chest back and lift under it.
                    load=Pulse(k,-.6f,1.48f,2.88f);
                    drive=Pulse(k,1.83f,3.88f,6.85f);
                    wake=Pulse(k,2.52f,4.68f,7f);
                    Strike(2.2f*load-3.5f*drive,4.2f*load-3.8f*drive,
                        5.4f*load-10.2f*drive,2f*load-7.2f*drive,4f*load-10f*wake);
                    break;
                case "Wall Slash":
                    drive=Pulse(k,.85f,2.55f,5.4f);
                    wake=Pulse(k,1.6f,3.2f,6f);
                    Strike(3.5f*drive,1.4f*drive,8f*drive,3f*drive,9f*wake);
                    break;
                case "v3 Down Slash":
                case "DownSpike":
                    bool arc=clip=="v3 Down Slash";
                    drive=Pulse(k,-.18f,arc?1.84f:1.58f,arc?5.9f:5.38f);
                    wake=Pulse(k,.8f,arc?3.64f:2.7f,arc?7f:6f);
                    Strike(2.8f*drive-(arc?4.2f:1f)*wake,4.5f*drive,
                        8.8f*drive-(arc?5.7f:2f)*wake,5f*drive,5.4f*wake);
                    break;
                case "Dash Attack":
                    drive=Pulse(k,-.63f,.98f,2.96f);
                    wake=Pulse(k,-.1f,1.68f,3f);
                    Strike(4.5f*drive,2.6f*drive,8f*drive,2.4f*drive,10.5f*wake);
                    break;
                case "Dash Upper":
                    load=Pulse(k,-.65f,.7f,1.99f);
                    drive=Pulse(k,1.18f,3.33f,5f);
                    wake=Pulse(k,1.96f,3.71f,5f);
                    Strike(2f*load-2.8f*drive,3f*load-3.8f*drive,
                        5f*load-9f*drive,2.3f*load-6.2f*drive,4f*load-8f*wake);
                    break;
                case "Slash_Charged":
                    // The charged effect opens late at 15 body keys/sec.
                    // Keep the initial draw quiet, then drive into its arc.
                    load=Pulse(k,.25f,2.08f,3.58f);
                    drive=Pulse(k,3.38f,5.34f,7.98f);
                    wake=Pulse(k,4.4f,6.21f,8.84f);
                    Strike(5.8f*drive-2.6f*load,3.4f*drive+1.7f*load,
                        10.6f*drive-5.4f*load,5.1f*drive-2.1f*load,12.4f*wake-3.4f*load);
                    break;
            }
        }
        void WandererBeat(float k){
            float load,drive,wake;
            switch(clip){
                // At 25 fps the first key already has the blade out. No
                // anticipation before contact, leave room for the next jab.
                case "SlashAlt":
                case "Wall Slash":
                    drive=Pulse(k,-.5f,.84f,2.75f);
                    wake=Pulse(k,.02f,1.54f,3f);
                    Strike(4.4f*drive,2.3f*drive,8.9f*drive,3.5f*drive,8.4f*wake);
                    break;
                case "Slash":
                    drive=Pulse(k,-.4f,1.04f,3.4f);
                    wake=Pulse(k,.17f,1.8f,3.95f);
                    Strike(5.1f*drive,-2.8f*drive,9.5f*drive,1.65f*drive,9.2f*wake);
                    break;
                case "UpSlash":
                    load=Pulse(k,-.26f,.55f,1.65f);
                    drive=Pulse(k,.76f,1.97f,3.87f);
                    wake=Pulse(k,1.1f,2.47f,4f);
                    Strike(1.5f*load-1.4f*drive,2.1f*load-4.8f*drive,
                        2.6f*load-7.4f*drive,-5.6f*drive,-6f*wake);
                    break;
                case "DownSlashAlt":
                case "DownSlash":
                    bool far=clip=="DownSlashAlt";
                    drive=Pulse(k,.64f,2.26f,5.31f);
                    wake=Pulse(k,1.65f,3.46f,6f);
                    Strike(2.5f*drive-(far?2.9f:1f)*wake,4.2f*drive,
                        (far?8.5f:7.4f)*drive,5.1f*drive,6.4f*wake);
                    break;
                case "Wanderer Dash Attack":
                case "Wanderer Dash Attack Alt":
                    bool first=clip=="Wanderer Dash Attack";
                    drive=Pulse(k,-.07f,first?1.33f:1.65f,3.94f);
                    wake=Pulse(k,.64f,first?2.02f:2.4f,4f);
                    Strike((first?4.6f:5.6f)*drive,(first?-4.8f:0f)*drive,
                        (first?8f:9.7f)*drive,(first?1.2f:2.7f)*drive,11.6f*wake);
                    break;
                case "Wanderer RecoilStab":
                    load=Pulse(k,-.25f,.87f,1.95f);
                    drive=Pulse(k,1.13f,2.51f,4.88f);
                    wake=Pulse(k,1.8f,3.03f,5f);
                    Strike(5.2f*drive-2.6f*load,1.7f*drive+1.4f*load,
                        10f*drive-3.2f*load,4.1f*drive,11f*wake-2f*load);
                    break;
                case "Copy of Slash_Charged":
                case "Slash_Charged":
                    // The short cut starts two keys into the same double jab.
                    if(clip=="Copy of Slash_Charged")k+=2f;
                    float one=Pulse(k,.44f,1.99f,4.6f);
                    float two=Pulse(k,6.07f,7.16f,10.7f);
                    load=Pulse(k,4.74f,5.96f,6.94f);
                    wake=Pulse(k,1.12f,2.71f,5.16f)+Pulse(k,6.59f,7.97f,11f);
                    Strike(4f*one+5.2f*two-2.1f*load,1.7f*one+2.4f*two+1.4f*load,
                        8.5f*one+10.5f*two-4f*load,2.3f*one+4.3f*two,10f*wake-2.6f*load);
                    break;
            }
        }
        // Rotate a bone by the change in direction of its segment. The bone
        // and the line to its child need not share the exact same angle.
        static Transform2 AlignLink(Transform2 old,Vector2 p,Vector2 from,Vector2 to){
            float g=1f/Mathf.Sqrt(from.sqrMagnitude*to.sqrMagnitude);
            float c=Vector2.Dot(from,to)*g,s=(from.x*to.y-from.y*to.x)*g;
            return new Transform2{x=p.x,y=p.y,c=old.c*c-old.s*s,s=old.s*c+old.c*s};
        }
        static Vector2 Point(Transform2 p){return new Vector2(p.x,p.y);}

        // Move a shoulder or hip inside the costume. Solve both links back
        // to the *original* wrist/ankle, never moving either end attachment.
        // Preserve the bend side; near full extension, let the shoulder slide
        // in the jacket instead of flipping the elbow across the blade.
        void PinChain(int root,int end,Vector2 offset,bool arm){
            Transform2 a=pose[root],b=pose[root+1];
            Vector2 p=Point(a),q=Point(b),r=Point(pose[end]);
            Vector2 u=q-p,v=r-q,axis=p+offset-r;
            float aa=u.sqrMagnitude,bb=v.sqrMagnitude,goal=axis.magnitude;
            if(aa<1f||bb<1f||goal<1f)return;
            float length=Mathf.Sqrt(aa)+Mathf.Sqrt(bb);
            float before=(p-r).magnitude,slack=Mathf.Max(0f,length-before);
            float distance=goal;
            if(goal>before){
                distance=length-slack*slack/(slack+(goal-before));
            }else if(arm){
                distance=before-Mathf.Min(before-goal,Mathf.Min(4.2f,slack*1.45f));
            }
            axis/=goal;
            float along=(distance*distance+bb-aa)/(2f*distance);
            float height=Mathf.Sqrt(Mathf.Max(0f,bb-along*along));
            float cross=u.x*v.y-u.y*v.x;
            if(cross<(arm?0f:-.1f))height=-height;
            Vector2 origin=r+axis*distance;
            Vector2 joint=r+axis*along+new Vector2(-axis.y,axis.x)*height;
            pose[root]=AlignLink(a,origin,u,joint-origin);
            pose[root+1]=AlignLink(b,joint,v,r-joint);
        }
        void Strike(float dx,float dy,float lean,float gaze,float wake){
            struck=true;
            if(AirStrike){
                dx*=.74f;dy*=.64f;lean*=1.14f;gaze*=1.14f;wake*=.82f;
            }
            TiltStrike(dx,dy,lean,gaze);
            SweepStrike(wake);
        }
        static Vector2 Socket(Transform2 point,Transform2 pivot,float dx,float dy,float c,float s){
            float x=point.x-pivot.x,y=point.y-pivot.y;
            return new Vector2(dx+x*(c-1f)-y*s,dy+y*(c-1f)+x*s);
        }
        void TiltStrike(float dx,float dy,float lean,float gaze){
            if(Mathf.Abs(lean)+Mathf.Abs(dx)+Mathf.Abs(dy)>.001f){
                Transform2 waist=pose[4];
                float c=Mathf.Cos(lean*R),s=Mathf.Sin(lean*R);
                // The near blade (25) precedes its own shoulder (28).
                Vector2 far=type==Hit?Vector2.zero:Socket(pose[12],waist,dx,dy,c,s);
                Vector2 near=type==Hit?Vector2.zero:Socket(pose[28],waist,dx,dy,c,s);
                for(int j=3;j<pose.Length;j++){
                    int flags=mask[j];
                    // Once a movement clip takes over both arms are free.
                    // Translate each arm, glove and blade as a unit without
                    // adding a wrist rotation or disturbing the boot anchors.
                    if(type!=Hit&&(flags&(Far|Near))!=0){
                        Vector2 move=(flags&Far)!=0?far:near;
                        pose[j].x+=move.x;pose[j].y+=move.y;
                        continue;
                    }
                    if((flags&Tail)!=0){pose[j].x+=dx;pose[j].y+=dy;continue;}
                    bool arm=j==12||j==28,leg=j==15||j==31;
                    if(!arm&&!leg&&j>4&&((flags&Upper)==0||(flags&(Near|Far))!=0))continue;
                    Transform2 a=pose[j];
                    Vector2 offset=Socket(a,waist,dx,dy,c,s);
                    if(arm||leg){
                        PinChain(j,arm?j+10:j+5,arm?offset*.79f:offset,arm);
                    }else{
                        pose[j]=new Transform2{x=a.x+offset.x,y=a.y+offset.y,c=a.c*c-a.s*s,s=a.c*s+a.s*c};
                    }
                }
                // Keep the eyes on the target as the waist rolls under them.
                Rotate(Head,6,gaze-lean);
            }
        }
        void SweepStrike(float wake){
            // The ends of the hair and coat finish after the body. Use the
            // clip clock here too, so hitstop holds the entire silhouette.
            Rotate(BackHair,7,.63f*wake);
            Rotate(HairTip,60,.41f*wake);
            Rotate(Fringe,6,.18f*wake);
            Rotate(Coat,5,.56f*wake);
            Rotate(Tail,40,.76f*wake);
            Rotate(TailTip,57,.31f*wake);
            Rotate(EarL,18,-.45f*wake);
            Rotate(EarR,34,-.3f*wake);
        }
    }
}
