// Per-clip accents for Hunter, Beast, Shaman, Architect, Witch and Seafarer.
// The unit here is one original body key. Damage and effects have independent
// clocks. Nothing in this layer retimes a sample or edits a weapon endpoint.
using UnityEngine;
using Route = Lappland.Live.Strike;
namespace Lappland.Live {
    internal sealed partial class MotionDynamics {
        public Route AttackRoute;
        void CrestBeat(float k){
            switch(lastCrest){
                case 1:HunterBeat(k);break;
                case 3:case 5:BeastBeat(k,lastCrest==5);break;
                case 4:ShamanBeat(k);break;
                case 6:ArchitectBeat(k);break;
                case 7:WitchBeat(k);break;
                case 8:SeafarerBeat(k);break;
            }
        }

        // Let the shoulder finish its previous roll under a longer wind-up.
        // Keep the short hand-off for instant strikes, e.g. Hunter normals.
        float ComboSpan(string next){
            if(lastCrest==2)return 1.12f;
            if(lastCrest==7){
                if(next=="Slash"||next=="SlashAlt"||next=="UpSlash")return 2.36f;
                if(next=="Slash_Charged_Loop")return 1.94f;
            }
            if(lastCrest==6&&(next=="Slash"||next=="SlashAlt"))return 1.69f;
            if(lastCrest==8&&next.EndsWith(" Tear",System.StringComparison.Ordinal))return 1.74f;
            return 1.31f;
        }

        // In a dive or a hook pull the torso can pass vertical. Move down
        // the local spine and across it, even when the head is below the hip.
        void Incline(float forward,float down,float roll,float look,float wake){
            Transform2 b=pose[5];
            Strike(-b.s*forward-b.c*down,b.c*forward-b.s*down,roll,look,wake);
        }
        // A clean lift under a vertical hit, with the knees bending first.
        void Lift(float k,float peak,float end,float power){
            float low=power*Pulse(k,-.25f,peak*.47f,peak*.87f);
            float up=power*Pulse(k,peak*.45f,peak,end);
            float trail=power*Pulse(k,peak*.66f,peak+.65f,end+.24f);
            Strike(2f*low-1.7f*up,2.9f*low-4.1f*up,3.4f*low-7.9f*up,1.8f*low-6.1f*up,3f*low-7.8f*trail);
        }
        // The wall pose is already mirrored by the source segment.
        void WallCut(float k,float start,float peak,float end,float power){
            float push=power*Pulse(k,start,peak,end);
            float wake=power*Pulse(k,start+.6f,peak+.62f,end+.35f);
            Strike(3.2f*push,1.2f*push,7.6f*push,2.6f*push,9.2f*wake);
        }

        void HunterBeat(float k){
            float hit,trail,first,second,low;
            switch(clip){
                // Key zero is already a live reach. SlashAlt travels down
                // and away; the returning near blade rises above the guard.
                case "SlashAlt":
                    hit=Pulse(k,-.55f,.98f,3.34f);
                    trail=Pulse(k,.04f,1.82f,4f);
                    Strike(4.1f*hit,1.9f*hit,8.1f*hit,3.1f*hit,8.8f*trail);
                    break;
                case "Slash":
                    hit=Pulse(k,-.42f,1.14f,3.62f);
                    trail=Pulse(k,.16f,1.99f,4f);
                    Strike(4.5f*hit,-2.6f*hit,8.9f*hit,1.4f*hit,9.4f*trail);
                    break;
                case "UpSlash":Lift(k,2.32f,5.72f,1.03f);break;
                case "Wall Slash":WallCut(k,-.57f,1.27f,5.2f,1f);break;
                case "Dash Attack":
                    hit=Pulse(k,-.83f,.88f,2.28f);
                    Strike(4.2f*hit,1.1f*hit,8.8f*hit,2.3f*hit,10.5f*Pulse(k,-.19f,1.24f,2.38f));
                    break;
                case "Dash Attack Recover":
                    hit=1f-Ease(k);
                    Strike(-1.25f*hit,1.8f*hit,-2.8f*hit,-1.2f*hit,5f*hit);
                    break;
                case "DownSpike":
                    // Keys 2 and 3 repeat while falling. Keep the compression
                    // constant there, including when the player holds down.
                    hit=Pulse(k,-.75f,.8f,2f);
                    Incline(1.4f+1.2f*hit,2.6f+1.3f*hit,3.1f+3.4f*hit,2.4f+2f*hit,5f+3f*hit);
                    break;
                case "Downspike Recovery":
                    hit=1f-Ease(k/2.68f);
                    Incline(1.9f*hit,2.4f*hit,4.8f*hit,2.8f*hit,6.6f*hit);
                    break;
                case "Slash_Charged":
                    // Two separate colliders, opening at keys 4 and 7.
                    low=Pulse(k,.62f,2.6f,3.93f);
                    first=Pulse(k,2.83f,4.14f,6.71f);
                    second=Pulse(k,5.86f,7.13f,10.6f);
                    trail=Pulse(k,3.4f,4.92f,7.13f)+Pulse(k,6.64f,7.96f,11.42f);
                    Strike(4.7f*first+4.3f*second-2.1f*low,2f*low+1.4f*first-2.3f*second,
                        9.4f*first+8.7f*second-4.2f*low,3.5f*first+1.2f*second-2.3f*low,10.6f*trail-3f*low);
                    break;
            }
        }
        void BeastBeat(float k,bool rage){
            float lunge,brace,wake;
            float force=rage?1.14f:1f;
            if(AttackRoute==Route.Spin||AttackRoute==Route.SpinRage){
                // The centre used by SpinCore is the exact post-skin AABB
                // of the head, trunk and legs. Leave all of those untouched.
                // The centrifugal sweep follows spin phase, never elapsed dt.
                float duration=clip=="Dash SpinBall"?13f:clip.Contains("Rebound")?4f:
                    clip.Contains("Grind")?3f:AttackRoute==Route.SpinRage?6f:5f;
                float phase=2f*Mathf.PI*k/duration;
                float fan=AttackRoute==Route.SpinRage?16f:12f;
                if(clip.Contains("Grind"))fan*=.78f;
                SweepStrike(fan*(.78f-.22f*Mathf.Cos(phase)));
                Rotate(TailTip,57,4.4f*Mathf.Sin(phase));
                return;
            }
            switch(clip){
                case "SlashAlt":case "Slash":
                    bool far=clip=="SlashAlt";
                    brace=Pulse(k,-.4f,.34f,1.07f);
                    lunge=force*Pulse(k,.22f,far?1.51f:1.85f,3.92f);
                    wake=force*Pulse(k,.8f,far?2.1f:2.45f,4f);
                    Strike(4.4f*lunge-1.5f*brace,(far?2.2f:-.8f)*lunge+2f*brace,
                        (far?9.5f:8.2f)*lunge-3.1f*brace,(far?4.4f:2.4f)*lunge,11.5f*wake-2.2f*brace);
                    break;
                case "UpSlash":
                    brace=Pulse(k,-.32f,.9f,2.18f);
                    float back=Pulse(k,1f,2.46f,4.13f);
                    lunge=Pulse(k,2.98f,4.18f,6f);
                    Strike(2.2f*brace-2.7f*back+2.1f*lunge,3.3f*brace-3.8f*back-2.9f*lunge,
                        force*(4f*brace-7.4f*back+5.6f*lunge),-5.6f*back-3f*lunge,force*(8f*lunge-8.1f*back));
                    break;
                case "Wall Slash":WallCut(k,.1f,2.11f,5.34f,1.18f*force);break;
                case "Dash Attack Slash":
                    lunge=force*Pulse(k,-.27f,1.43f,3.05f);
                    Incline(3.8f*lunge,2.1f*lunge,8.6f*lunge,3.8f*lunge,11.2f*force*Pulse(k,.26f,1.86f,3.1f));
                    break;
                case "Slash_Charged":
                case "NeedleArt Dash":
                    // Double cut or three staggered rushes, with a partial
                    // recovery between contacts at 12/15 body keys per second.
                    bool rush=clip=="NeedleArt Dash";
                    float one=rush?Pulse(k,-.28f,1.14f,2.93f):Pulse(k,1.24f,2.86f,4.8f);
                    float two=rush?Pulse(k,2.65f,4.04f,5.52f):Pulse(k,4.56f,6.05f,8f);
                    float three=rush?Pulse(k,5.18f,6.02f,7f):0f;
                    lunge=.96f*one+.92f*two+three;
                    wake=rush?Pulse(k,.4f,1.58f,3.51f)+Pulse(k,3.17f,4.56f,5.9f)+Pulse(k,5.65f,6.38f,7f):
                        Pulse(k,1.77f,3.48f,5.55f)+Pulse(k,5.09f,6.52f,8f);
                    Strike(4.3f*lunge,-1.8f*one+2f*two-1.5f*three,9.5f*lunge,3f*lunge,11.5f*wake);
                    break;
                case "Dash Attack Antic":case "SpinBall Antic":
                    brace=Ease((k+.3f)/1.3f);
                    Strike(-1.8f*brace,2.4f*brace,-3.5f*brace,-1.4f*brace,-2.4f*brace);
                    break;
                case "SpinBall Launch":case "Dash Attack Leap":
                    lunge=clip=="SpinBall Launch"?Pulse(k,-.54f,.94f,3f):1f-Ease(k/1.36f);
                    Incline(1.6f*lunge,-2.3f*lunge,4.6f*lunge,1.5f*lunge,7.8f*lunge);
                    break;
                case "SpinBall Bounce":
                    Incline(0f,2.6f,-2.8f,-2f,5.4f);
                    break;
            }
        }
        void ShamanBeat(float k){
            float brace,cast,settle,wake;
            switch(clip){
                case "SlashAlt":case "Slash":
                    // Release is on cell 1. Pull back after release instead of
                    // continuing to lean into the travelling projectile.
                    bool low=clip=="SlashAlt";
                    cast=Pulse(k,-.12f,1.06f,2.46f);
                    settle=Pulse(k,1.61f,2.45f,4f);
                    wake=Pulse(k,.63f,1.84f,3.83f);
                    Strike(3.4f*cast-1.55f*settle,(low?1.8f:-2.3f)*cast-1.4f*settle,
                        7.85f*cast-3.2f*settle,(low?2.4f:1f)*cast-2.4f*settle,9.2f*wake-2f*settle);
                    break;
                case "UpSlash":Lift(k,2.08f,4.72f,.97f);break;
                case "Wall Slash":WallCut(k,-.19f,1.04f,3.77f,.94f);break;
                case "Dash Attack Antic":case "Dash Attack Leap":
                    brace=clip=="Dash Attack Antic"?Ease((k+.24f)/1.24f):1f-Ease(k/1.6f);
                    Strike(-1.8f*brace,1.5f*brace,-3.3f*brace,-1.4f*brace,-3f*brace);
                    break;
                case "Dash Attack Slash":
                    brace=Pulse(k,-.5f,.42f,1.38f);
                    cast=Pulse(k,.71f,2.14f,4.76f);
                    Strike(3.5f*cast-2f*brace,1.2f*cast,7.3f*cast-3.1f*brace,2.7f*cast,10f*Pulse(k,1.44f,2.9f,5f));
                    break;
                case "DownSlash":
                    brace=Pulse(k,-.5f,.57f,1.62f);
                    cast=Pulse(k,.83f,2.06f,4.65f);
                    settle=Pulse(k,2.76f,4.05f,6f);
                    Incline(2f*cast-1.24f*settle,3.8f*cast-2.3f*brace-1.78f*settle,
                        7.4f*cast-3.2f*brace-2.9f*settle,4.3f*cast-1.6f*settle,8.3f*Pulse(k,1.26f,2.93f,5.6f));
                    break;
                case "Downspike Recovery":
                    // Take the weight of the downward cast before the
                    // rebound. Starting in recoil skips the catch entirely.
                    cast=1f-Ease(k/1.26f);
                    settle=Pulse(k,.53f,1.49f,2.7f);
                    Incline(1.28f*cast-1.14f*settle,2.84f*cast-1.47f*settle,4.72f*cast-2.8f*settle,
                        2.16f*cast-1.7f*settle,6.9f*cast-3.3f*settle);
                    break;
                case "Slash_Charged":
                    brace=Pulse(k,.18f,2.65f,3.95f);
                    cast=Pulse(k,2.98f,4.21f,6.63f);
                    settle=Pulse(k,5.4f,7.58f,11.23f);
                    wake=Pulse(k,3.7f,5.05f,8.37f);
                    Strike(4.6f*cast-2.2f*brace-1.6f*settle,2.4f*brace+2.6f*cast-2.4f*settle,
                        9.2f*cast-4.2f*brace-3.7f*settle,3.2f*cast-2f*brace-2.9f*settle,11f*wake-4.5f*settle);
                    break;
            }
        }

        // Hold pressure through a drill or a moving thrust. Only the loose
        // cloth has a small periodic component, at the authored loop length.
        void DrillBeat(float k,bool powered,bool grinding){
            float period=grinding?(powered?4f:2f):(powered?6f:3f);
            float ripple=Mathf.Sin(2f*Mathf.PI*k/period);
            float force=powered?1.18f:AttackRoute==Route.Down?.82f:1f;
            float dip=grinding?2.1f:2.9f;
            Incline(1.7f*force,dip*force,(grinding?3.5f:4.9f)*force,
                2f*force,(7.5f+1.35f*ripple)*force);
        }
        void ArchitectBeat(float k){
            float drive,load,hold;
            switch(clip){
                case "SlashAlt":case "Slash":case "SlashAlt Old":case "Slash Old":
                    bool far=clip=="SlashAlt"||clip=="SlashAlt Old";
                    bool old=clip=="Slash Old"||clip=="SlashAlt Old";
                    load=Pulse(k,-.45f,.6f,1.39f);
                    hold=Ease((k-(old?.89f:.67f))/1.27f)*(1f-Ease((k-(old?2.55f:3.04f))/1.78f));
                    drive=hold+.19f*Pulse(k,1.32f,2.06f,2.86f);
                    Strike(5.5f*drive-2.2f*load,(far?-.7f:-3.45f)*drive+1.2f*load,
                        6.5f*drive-3.7f*load,(far?1.85f:.8f)*drive-1.7f*load,9.6f*Pulse(k,1.38f,2.76f,5f));
                    break;
                case "UpSlash":Lift(k,2.51f,4.77f,.98f);break;
                case "Wall Slash":WallCut(k,-.08f,1.34f,2.99f,1.07f);break;
                case "Dash Attack Charge":case "DownSpike Charge":
                    bool level=clip=="Dash Attack Charge";
                    load=Ease((k+.15f)/(level?4.5f:5.5f));
                    Incline(-2.8f*load,2.3f*load,-5.2f*load,-1.8f*load,-3.3f*load);
                    break;
                case "Dash Attack Antic":Strike(-2.6f,2.25f,-4.6f,-1.4f,-3f);break;
                case "Dash Attack":
                    // Config switches may replace this very cell. Read the
                    // resolved strike, not the clip name or previous frame.
                    drive=AttackRoute==Route.DashCharged?1.17f:.88f;
                    Strike(5.5f*drive,-1.5f*drive,7.2f*drive,1.45f*drive,
                        drive*(9.5f+1.4f*Mathf.Sin(k*2f*Mathf.PI/3f)));
                    break;
                case "DownSpike Antic":
                    load=Ease(k/1.16f);
                    Incline(1.1f*load,1.3f*load,3.8f*load,2f*load,5.8f*load);
                    break;
                case "DownSpike":case "DownSpike Charged":
                    DrillBeat(k,AttackRoute==Route.DrillCharged,false);break;
                case "Drill Grind":case "Drill Grind Charged":
                    DrillBeat(k,AttackRoute==Route.DrillCharged,true);break;
                case "DownSpike Recovery":
                    hold=1f-Ease(k/2.95f);
                    Incline(1.8f*hold,2.2f*hold,4.7f*hold,1.65f*hold,7.2f*hold);
                    break;
                case "Slash_Charged":
                    // The front damager stays out from key 5 through 7.
                    // Brace there instead of pumping the shoulder twice.
                    load=Pulse(k,-.22f,2.95f,4.68f);
                    hold=Ease((k-3.32f)/1.52f)*(1f-Ease((k-7.1f)/2.87f));
                    drive=hold+.14f*Pulse(k,4.25f,5.13f,6.14f)+.11f*Pulse(k,6f,7.04f,8.08f);
                    Strike(5.92f*drive-3.1f*load,2.1f*load-.86f*drive,
                        7.7f*drive-5.6f*load,2.3f*drive-1.8f*load,11.6f*Pulse(k,3.94f,5.78f,9.91f)-3.4f*load);
                    break;
            }
        }
        void WitchBeat(float k){
            float windup,snap,recoil,wake;
            switch(clip){
                // The whip makes a long arc. Keep the guard back until the
                // third key, then bring the shoulder across just before 4.
                case "SlashAlt":case "Slash":
                    bool high=clip=="SlashAlt";
                    windup=Pulse(k,-.17f,1.28f,3.09f);
                    snap=Pulse(k,2.38f,high?3.87f:4.07f,6.84f);
                    wake=Pulse(k,3.14f,4.88f,7f);
                    Strike(4.6f*snap-2.5f*windup,1.75f*windup+(high?1.3f:-1.6f)*snap,
                        (high?9.1f:10.2f)*snap-5.4f*windup,(high?3.3f:2f)*snap-2.4f*windup,11.8f*wake-4.6f*windup);
                    break;
                case "UpSlash":Lift(k,3.95f,5.89f,1.13f);break;
                case "Wall Slash":WallCut(k,2.18f,3.95f,5.86f,1.12f);break;
                case "Dash Attack Antic 1":case "Dash Attack Antic 2":
                    Strike(-1.8f,1.44f,-3.75f,-1.5f,-3f);
                    break;
                case "Dash Attack 1":
                    snap=Pulse(k,-.13f,1.04f,2.23f);
                    Strike(3.8f*snap,-2.6f*snap,8f*snap,1.2f*snap,9f*Pulse(k,.28f,1.39f,2.45f));
                    break;
                case "Dash Attack 2":
                    snap=Ease((k+.28f)/1.28f);
                    Strike(4.7f*snap,-1.7f*snap,8.1f*snap,1.8f*snap,9.7f*snap);
                    break;
                case "Dash Attack Recover":
                    Strike(1.25f,.9f,2.6f,1f,4.2f);
                    break;
                case "DownSpike Antic":
                    windup=Pulse(k,-.25f,1.14f,2.58f);
                    Incline(-2f*windup,-1.7f*windup,-4.6f*windup,-2.5f*windup,-4.2f*windup);
                    break;
                case "DownSpike":
                    snap=Pulse(k,.39f,2.31f,4.96f)*(AttackRoute==Route.Down?.88f:1f);
                    Incline(2f*snap,3.55f*snap,7.4f*snap,4.2f*snap,8f*Pulse(k,1.19f,3f,5f));
                    break;
                case "DownSpike Recovery":
                    recoil=1f-Ease(k/2.93f);
                    Incline(1.25f*recoil,1.8f*recoil,4.5f*recoil,2.7f*recoil,7.6f*recoil);
                    break;
                case "Downspike Followup":case "Sprint Followup":
                    bool diving=clip=="Downspike Followup";
                    snap=diving?Pulse(k,-.1f,1.92f,3f):Pulse(k,-.57f,.83f,2f);
                    Incline(3.1f*snap,1.6f*snap,6.6f*snap,2.8f*snap,8.4f*snap);
                    break;
                case "Slash_Charged":
                    windup=Pulse(k,-.11f,1.19f,2.67f);
                    float one=Pulse(k,1.78f,3.21f,5.18f);
                    float two=Pulse(k,4.91f,5.94f,7f);
                    snap=.96f*one+.87f*two;
                    wake=Pulse(k,2.28f,3.94f,5.96f)+.73f*Pulse(k,5.26f,6.31f,7f);
                    Strike(4.4f*snap-2.36f*windup,1.85f*windup-2.4f*one+1.3f*two,
                        9.1f*snap-4.3f*windup,2.3f*snap-2.2f*windup,10f*wake-3.7f*windup);
                    break;
                case "Slash_Charged_Loop":
                    // Adjacent contact keys 2 and 3 share one roll. End
                    // neutral so a repeated clip has no extra reset motion.
                    snap=Pulse(k,.52f,2.57f,4.98f);
                    wake=Pulse(k,1.19f,3.24f,5f);
                    Strike(3.8f*snap,-2.4f*snap+2f*wake,8.5f*snap,2.6f*wake,9.7f*wake);
                    break;
                case "Revenge Slash":
                    windup=Pulse(k,-.46f,1.5f,3.18f);
                    snap=Pulse(k,2.45f,3.95f,5.98f);
                    wake=Pulse(k,3.22f,4.64f,6f);
                    Strike(5.4f*snap-3f*windup,2.61f*windup+1.25f*snap,
                        10.1f*snap-5.9f*windup,3.9f*snap-2.3f*windup,12f*wake-4.1f*windup);
                    break;
            }
        }
        void SeafarerBeat(float k){
            float brace,hit,tug,wake;
            switch(clip){
                case "SlashAlt":case "Slash":
                    bool lead=clip=="SlashAlt";
                    brace=Pulse(k,-.29f,1.02f,2.17f);
                    hit=Pulse(k,1.19f,lead?2.77f:3.04f,4.97f);
                    wake=Pulse(k,1.96f,3.48f,5f);
                    Strike(4.8f*hit-1.94f*brace,(lead?1.4f:-2.7f)*hit+1.96f*brace,
                        8.5f*hit-3.6f*brace,(lead?2.96f:1.36f)*hit-1.6f*brace,10.7f*wake-3.1f*brace);
                    break;
                case "UpSlash":Lift(k,3.49f,6.41f,1.08f);break;
                case "Wall Slash":WallCut(k,1.09f,3.22f,6.57f,1.13f);break;
                case "Downstab Antic":
                    brace=Ease((k+.08f)/2.14f);
                    Incline(1.4f*brace,1.75f*brace,4.1f*brace,2.3f*brace,6.2f*brace);
                    break;
                case "Downstab":
                    hit=Pulse(k,-.71f,.69f,2.22f);
                    Incline(1.4f*hit,3.6f*hit,5.3f*hit,3.3f*hit,7.3f*hit);
                    break;
                case "Dash Attack Antic":case "Needle Art Antic":
                    brace=Ease((k+.22f)/(clip=="Dash Attack Antic"?1.22f:2.1f));
                    Strike(-2.14f*brace,1.45f*brace,-4.8f*brace,-1.76f*brace,-3f*brace);
                    break;
                case "Dash Attack Leap":
                    hit=Pulse(k,1.27f,3.81f,5.42f);
                    Incline(2.1f*hit,-2f*hit,4.9f*hit,1.45f*hit,6.9f*hit);
                    break;
                case "Dash Attack Slash":
                    hit=Pulse(k,-.83f,.55f,2.17f);
                    Incline(3.8f*hit,-1.4f*hit,7.5f*hit,2.1f*hit,9.2f*Pulse(k,-.23f,1.17f,2.3f));
                    break;
                // Catch on a straight arm. When the hook sets, take the
                // weight back through the trunk; release only on the tear.
                case "Slash Hook":case "SlashAlt Hook":case "Dash Attack Hook":
                    float end=clip=="Slash Hook"?3f:clip=="SlashAlt Hook"?2f:4f;
                    hit=1f-Ease(k/(end*.58f));
                    tug=Pulse(k,.11f,end*.66f,end+.38f);
                    Incline(2.4f*hit-2.7f*tug,1.4f*tug,5.2f*hit-6.7f*tug,2f*hit-2.8f*tug,5.4f*hit-6f*tug);
                    break;
                case "UpSlash Hook":case "Downstab Hook":
                    bool above=clip=="UpSlash Hook";
                    tug=above?Pulse(k,-.38f,1.73f,3.05f):Pulse(k,-.34f,.98f,2.15f);
                    // In the dive the head is below the hips. Keep the
                    // shoulder compressed into the catch before pulling up.
                    hit=above?0f:1f-Ease(k/1.05f);
                    Incline(1.18f*hit-1.7f*tug,3.1f*hit+2.7f*tug,4.4f*hit+(above?-5.6f:5.1f)*tug,
                        2.8f*hit+(above?-3f:2f)*tug,6.5f*hit-6.6f*tug);
                    break;
                case "Slash Tear Antic":case "SlashAlt Tear Antic":case "Dash Attack Tear Antic":
                    brace=Ease((k+.31f)/(clip=="Dash Attack Tear Antic"?2.1f:1.29f));
                    Incline(1.5f*brace,1.2f*brace,4.2f*brace,1.7f*brace,4.1f*brace);
                    break;
                case "Slash Tear":case "SlashAlt Tear":case "Dash Attack Tear":
                    bool dash=clip=="Dash Attack Tear";
                    tug=Pulse(k,.26f,2.13f,dash?5.96f:4.96f);
                    wake=Pulse(k,1.28f,2.9f,dash?6f:5f);
                    Incline(-3.56f*tug,-1.65f*tug,(dash?-6.9f:-8.4f)*tug,-3.9f*tug,-10.2f*wake);
                    break;
                case "UpSlash Tear":case "Downstab Tear":
                    bool high=clip=="UpSlash Tear";
                    tug=Pulse(k,.15f,high?1.86f:2.43f,4.98f);
                    Incline(-1.95f*tug,(high?3f:-3f)*tug,-6.54f*tug,-3.1f*tug,
                        -8.4f*Pulse(k,.92f,2.77f,5f));
                    break;
                case "Hook Cancel":
                    tug=Pulse(k,-.43f,1.41f,4.89f);
                    Incline(-1.86f*tug,-.95f*tug,-4.3f*tug,-1.96f*tug,-6.8f*Pulse(k,.24f,2.42f,6f));
                    break;
                case "Needle Art Attack":
                    // The art has three contacts. Keep pressure between
                    // them, with a smaller shoulder pulse on each repeat.
                    float baseDrive=Ease((k-.75f)/2.1f)*(1f-Ease((k-7.19f)/1.79f));
                    float taps=Pulse(k,2f,3f,4f)+Pulse(k,4f,5f,6f)+Pulse(k,6f,7f,8f);
                    hit=.76f*baseDrive+.33f*taps;
                    Incline(4.1f*hit,-1.9f*hit,8.3f*hit,2.45f*hit,9.8f*Pulse(k,1.52f,4.62f,9f)+1.16f*taps);
                    break;
            }
        }
    }
}
