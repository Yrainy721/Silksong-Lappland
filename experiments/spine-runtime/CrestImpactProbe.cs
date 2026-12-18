// Isolated title tests. Never loaded by the game distribution.
using System;
using System.IO;
using System.Linq;
using System.Collections.Generic;
using UnityEngine;

public sealed partial class LapplandQA600 {
    sealed class Track609 {
        public string id,name,variant,route;
        public HeroController.ConfigGroup group;
        public tk2dSpriteAnimationClip clip;
        public Target target;
        public GameObject fixture;
        public Vector2 factor;
        public Vector3 basic;
        public bool charge;
        public bool Spin {get{return route=="11"||route=="12";}}
        public bool Air {get{return variant=="air";}}
        public bool Rage {get{return id=="5"||name.EndsWith(" Rage",StringComparison.Ordinal);}}
        public void SetGear(bool enabled,bool flip){
            if(target!=null){
                target.Enable(flip);
                if(charge){
                    var poly=target.b&&flip?target.b:target.a;
                    poly.transform.localScale=enabled?new Vector3(factor.x,1f,1f):Vector3.one;
                }else target.owner.transform.localScale=enabled?
                    Vector3.Scale(target.initial,new Vector3(factor.x,factor.y,1f)):target.initial;
            }else if(fixture){
                fixture.transform.localScale=enabled?Vector3.Scale(basic,new Vector3(factor.x,factor.y,1f)):basic;
            }
        }
        public void Reset(){
            if(target!=null)target.Reset();
            if(fixture)fixture.transform.localScale=basic;
        }
    }
    List<Track609> SixTracks609(tk2dSpriteAnimation knight,Dictionary<int,HeroController.ConfigGroup> groups){
        var libs=Resources.FindObjectsOfTypeAll<tk2dSpriteAnimation>();
        var library=new Dictionary<string,tk2dSpriteAnimation>{{"Knight",knight}};
        var targets=new Dictionary<string,Target>();
        var tools=new Dictionary<string,GameObject>();
        var tracks=new List<Track609>();
        Vector2 needle=GlobalSettings.Gameplay.LongNeedleMultiplier;
        foreach(string file in new[]{"strikes","crests","weapons"}){
            foreach(string line in File.ReadAllLines(Path.Combine(results,@"..\"+file+".tsv"))){
                string[] d=line.Split('\t');
                if(d[2]!="0"||d[0]=="2"||(d[3]!="main"&&d[3]!="air"))continue;
                bool hunter=file=="strikes",arms=file=="weapons";
                string lib=hunter?"Knight":d[arms?7:11],key=d[0]+"/"+d[4];
                if(!library.ContainsKey(lib))
                    library.Add(lib,libs.FirstOrDefault(x=>x&&x.name==lib&&x.clips!=null&&x.clips.Any(c=>c!=null&&c.name==d[1])));
                Check(library[lib],"missing animation library "+lib+" / "+d[1]);
                var q=new Track609{id=d[0],name=d[1],variant=d[3],route=d[4],clip=Clip(library[lib],d[1]),
                    group=groups[d[0]=="5"?3:Equipped(d[0])]};
                tracks.Add(q);
                if(q.route=="0")continue;
                Vector2 length=q.route=="3"?new Vector2(needle.y,needle.x):needle;
                if(arms){
                    if(!targets.ContainsKey(key))targets[key]=new Target(q.group,d);
                    q.target=targets[key];
                    q.charge=d[12]=="charge";
                    q.factor=d[12]=="override"?new Vector2(Number(d[13]),Number(d[14])):
                        d[12]=="needle"?length:q.charge?new Vector2(1.07f,1f):Vector2.one;
                }else{
                    if(!tools.ContainsKey(key))tools[key]=hunter?Fixture(q.group,d):CrestFixture(q.group,d);
                    q.fixture=tools[key];
                    q.basic=new Vector3(Number(d[6]),Number(d[7]),1f);
                    q.factor=q.Spin?new Vector2(1.1f,1.1f):d[hunter?10:12]=="1"?length:Vector2.one;
                }
            }
        }
        return tracks;
    }
    void Draw609(Track609 q,int i,float t,int face,float dt){
        Check(live.Draw(sprite,mr,q.clip,i,t,q.Air,q.group,q.Rage,new Vector2(face*8f,q.Air?-6f:0f),face,dt),
            "missing "+q.id+" "+q.name+" "+i);
        Check(mr.forceRenderingOff&&live.LiveLayer.enabled,"duplicate layer "+q.name);
    }
    void VerifySix(tk2dSpriteAnimation knight){
        var groups=new Dictionary<int,HeroController.ConfigGroup>{{1,FakeGroup("Default")},{3,FakeGroup("Warrior")},
            {4,FakeGroup("Shaman")},{6,FakeGroup("Toolmaster")},{7,FakeGroup("Witch")},{8,FakeGroup("Seafarer")}};
        var tracks=SixTracks609(knight,groups);
        bool inspect=File.Exists(Path.Combine(results,@"..\six-only.flag"));
        int oldW=W,oldH=H;
        if(inspect)ResetView(640,512);
        int samples=0,holds=0,extended=0,spin=0,turns=0,loops=0;
        float error=0f;
        using(var w=new StreamWriter(Path.Combine(results,@"..\six.tsv")))
        using(var gear=new StreamWriter(Path.Combine(results,@"..\six-gear.tsv"))){
          foreach(var q in tracks){
            string label=q.id+"\t"+q.name+"\t"+q.variant+"\t"+q.route+"\t"+Round(q.clip.fps);
            Check(Title,"left title");
            string wrap=q.clip.wrapMode.ToString();
            bool loop=q.route!="0"&&(wrap=="Loop"||wrap=="LoopSection");
            int middle=q.clip.frames.Length/2;
            var sample=new uint[4,q.clip.frames.Length];
            for(int mode=0;mode<4;mode++){
                bool flip=(mode&1)!=0;
                int face=flip?1:-1;
                float dt=.25f/q.clip.fps;
                live.Draw(sprite,mr,null,-1,0);
                live.Dynamics=mode<2;
                q.SetGear(false,flip);
                for(int i=0;i<q.clip.frames.Length;i++){
                    Set(q.clip,i,flip);
                    for(int j=0;j<4;j++){
                        float t=j*.25f;
                        Draw609(q,i,t,face,dt);
                        string prefix=label+"\t"+mode+"\t"+i+"\t"+j;
                        uint normal=Sample608(mode==0?w:null,prefix);
                        uint hand=lastHand608,foot=lastBoot608,scaled=hand;
                        if(j==2){
                            Draw609(q,i,t,face,dt);
                            Check(normal==Sample608(null,null),"hold "+prefix);
                            sample[mode,i]=normal;holds++;
                            if(mode<2&&q.route!="0"){
                                q.SetGear(true,flip);
                                Draw609(q,i,t,face,dt);
                                Sample608(null,null);scaled=lastHand608;
                                if(scaled!=hand)extended++;
                                if(q.Spin){error=Mathf.Max(error,SpinError());spin++;}
                                q.SetGear(false,flip);
                                Draw609(q,i,t,face,dt);
                                Check(normal==Sample608(null,null),"needle residue "+prefix);
                            }
                        }
                        if(mode<2&&q.Spin){error=Mathf.Max(error,SpinError());spin++;}
                        gear.WriteLine(prefix+"\t"+normal+"\t"+hand+"\t"+foot+"\t"+scaled+"\t"+XY(live.MotionHead)+"\t"+wrap+"\t"+q.clip.loopStart);
                        if(inspect&&mode==0&&j==0&&q.variant=="main"&&
                            (q.route!="0"||q.name.Contains("Tear")||q.name.Contains("Followup")||q.name.Contains("Antic")||q.name.Contains("Charge"))){
                            Check(Area(Read())>300,"empty "+prefix);
                            Snapshot("six-"+q.id+"-"+q.name+"-"+i);
                        }
                        samples++;
                    }
                }
                if(loop){
                    int start=wrap=="LoopSection"?q.clip.loopStart:0;
                    for(int pass=0;pass<3;pass++)for(int i=start;i<q.clip.frames.Length;i++){
                        Set(q.clip,i,flip);Draw609(q,i,.5f,face,dt);
                        Check(Sample608(null,null)==sample[mode,i],"loop drift "+label+" "+mode+" "+i);
                        loops++;
                    }
                }
                q.Reset();
            }
            // Keep the body clock frozen while reversing and toggling F8.
            // The result must match the exact same key played in isolation.
            live.Draw(sprite,mr,null,-1,0);
            foreach(int mode in new[]{0,1,3,1,0,2,0}){
                bool flip=(mode&1)!=0;
                live.Dynamics=mode<2;
                q.SetGear(false,flip);Set(q.clip,middle,flip);
                Draw609(q,middle,.5f,flip?1:-1,0f);
                Check(Sample608(null,null)==sample[mode,middle],"turn or toggle "+label+" "+mode);
                q.Reset();turns++;
            }
          }
        }
        Note("Six attacks "+tracks.Count+" tracks, "+samples+" subframes, "+holds+" holds, "+extended+" extensions, "+spin+" spins, pivot "+Round(error));
        Note("Six frozen turns and F8 "+turns+", loop frames "+loops);
        Check(error<.002f&&spin>0&&extended>0,"gear or spin");
        JoinSix609(knight,tracks,inspect);
        foreach(var g in groups.Values)Destroy(g.ActiveRoot);
        live.Draw(sprite,mr,null,-1,0);
        live.Dynamics=true;maps608.Clear();
        if(inspect)ResetView(oldW,oldH);
    }
    // Deliberately interrupt active clips, including shared-name alternate
    // colliders and loops. Read the mesh at 30/60/120/144 display frames/s.
    void JoinSix609(tk2dSpriteAnimation knight,List<Track609> tracks,bool inspect){
        int cases=0,ticks=0;
        var pose=(Array)Field604(Field604(live,"bank"),"bones");
        string[] paths={
            "1/SlashAlt/1/Slash","1/Slash/1.3/Run","1/UpSlash/2/Airborne/air","1/Slash_Charged/7/Idle",
            "3/SlashAlt/2/Slash","3/Slash/2/Run","5/Slash/2/Idle","5/UpSlash/3.8/Airborne/air",
            "3/SpinBall/3/SpinBall Grind","3/SpinBall Rage/4/SpinBall Rebound Rage","3/NeedleArt Dash/4/Run",
            "4/SlashAlt/1/Slash","4/Slash/1/Run","4/DownSlash/2/Downspike Recovery","4/Slash_Charged/4/Airborne/air",
            "6/SlashAlt/1.8/Slash","6/Slash/2/Idle","6/Dash Attack/1/Run","9/Dash Attack/1/Run",
            "6/DownSpike/1/Drill Grind","6/DownSpike Charged/3/Drill Grind Charged","10/DownSpike/1/Drill Grind",
            "7/SlashAlt/4/Slash","7/Slash/4/Run","7/Slash_Charged/4/Slash_Charged_Loop",
            "7/DownSpike/2/DownSpike Recovery","11/DownSpike/2/Land","7/Dash Attack 1/1/Dash Attack 2",
            "7/Revenge Slash/3.5/Airborne/air","7/Slash_Charged_Loop/3/Idle",
            "8/SlashAlt/3/SlashAlt Hook","8/SlashAlt Hook/2/SlashAlt Tear","8/Slash/3/Slash Hook",
            "8/Slash Hook/2/Hook Cancel","8/UpSlash/4/UpSlash Hook","8/UpSlash Hook/2/UpSlash Tear",
            "8/Downstab/1/Downstab Hook","8/Downstab Hook/2/Downstab Tear","8/Dash Attack Slash/1/Dash Attack Hook",
            "8/Dash Attack Hook/3/Dash Attack Tear","8/Needle Art Attack/4/Run","8/Slash/3/Land/air"
        };
        using(var log=new StreamWriter(Path.Combine(results,@"..\six-joins.tsv"))){
          foreach(string text in paths){
            var d=text.Split('/');
            var src=tracks.First(x=>x.id==d[0]&&x.name==d[1]&&x.Air==(d.Length>4));
            var dst=tracks.FirstOrDefault(x=>x.id==d[0]&&x.name==d[3]&&!x.Air);
            var dest=dst==null?Clip(knight,d[3]):dst.clip;
            foreach(int hz in new[]{30,60,120,144})foreach(int face in new[]{-1,1})foreach(bool on in new[]{false,true}){
                live.Draw(sprite,mr,null,-1,0);
                live.Dynamics=on;
                float dt=1f/hz;
                Vector2 last=Vector2.zero;
                for(int step=0;step<2;step++){
                    var q=step==0?src:dst;
                    var c=step==0?src.clip:dest;
                    float span=step==0?Number(d[2]):Mathf.Min(.15f*c.fps,c.frames.Length-.01f);
                    int count=Mathf.FloorToInt(span*hz/c.fps+.001f)+1;
                    if(q!=null)q.SetGear(false,face>0);
                    for(int tick=0;tick<count;tick++){
                        float k=Mathf.Min(c.frames.Length-.001f,tick*c.fps/hz);
                        int i=(int)k;Set(c,i,face>0);
                        if(q!=null)Draw609(q,i,k-i,face,dt);
                        else Check(live.Draw(sprite,mr,c,i,k-i,d[3]=="Airborne",null,false,
                            new Vector2(d[3]=="Run"?face*8f:0f,d[3]=="Airborne"?-6f:0f),face,dt),text);
                        uint full=Sample608(null,null);
                        var head=live.MotionHead;
                        float gap=Vector2.Distance(last,head);
                        last=head;
                        log.WriteLine(cases+"\t"+text+"\t"+hz+"\t"+face+"\t"+(on?1:0)+"\t"+step+"\t"+tick+"\t"+
                            (q!=null?1:0)+"\t"+full+"\t"+lastHand608+"\t"+lastBoot608+"\t"+XY(head)+"\t"+Round(gap)+"\t"+
                            XY(Pivot608(pose,23)-Pivot608(pose,22))+"\t"+XY(Pivot608(pose,25)-Pivot608(pose,38)));
                        if(tick==0&&q!=null){
                            Draw609(q,i,k-i,face,dt);Check(Sample608(null,null)==full,"held cut "+text);
                        }
                        if(inspect&&on&&hz==60&&face<0&&(step==0?tick==count-1:tick==0||tick==2||tick==4||tick==6)){
                            Read();Snapshot("join-"+Array.IndexOf(paths,text)+"-"+(step==0?0:tick+1));
                        }
                        ticks++;
                    }
                    if(q!=null)q.Reset();
                }
                cases++;
            }
          }
        }
        Note("Six joins "+cases+" paths, "+ticks+" ticks");
    }
}
