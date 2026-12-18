// Only the isolated QA scene creates these objects. Capture the rendered
// blade tips as well as both wrists, grips and the post-motion head marker.
using System;
using System.IO;
using System.Linq;
using System.Collections.Generic;
using UnityEngine;

public sealed partial class LapplandQA600 {
    readonly Dictionary<object,int[]> flowMap=new Dictionary<object,int[]>();
    readonly Vector2[] tipUV610=new Vector2[2];
    // A foreshortened guard can split one 14-vertex polygon into more
    // than 50 vertices. Identify the real tip by atlas address, not by
    // assuming a fixed vertex number in every mesh.
    int[] Endpoints610(bool reference=false){
        var seg=Field604(live,"uploaded");int[] tips;
        if(flowMap.TryGetValue(seg,out tips))return tips;
        var binds=(Array)Field604(seg,"binds");
        var lengths=(byte[])Field604(seg,"count");
        var uv=(Vector2[])Field604(seg,"uv");
        int a=0,b=0,j=0;tips=new[]{-1,-1};
        for(int i=0;i<lengths.Length;i++)for(int z=0;z<lengths[i];z++){
            int bone=(int)Field604(binds.GetValue(j++),"bone");
            if(bone!=23&&bone!=25)continue;
            int side=bone==23?0:1;
            if(reference&&(bone==23?a++:b++)==7)tipUV610[side]=uv[i];
            if((uv[i]-tipUV610[side]).sqrMagnitude<1e-12f)tips[side]=i;
        }
        Check(tips[0]>=0&&tips[1]>=0,"unarmed transition sample");
        flowMap.Add(seg,tips);return tips;
    }
    // Enter the same strike with four different earlier foot positions.
    // Once an attack takes over there is no valid planted leg to reuse.
    void ReverseStride610(tk2dSpriteAnimation knight,Track609 attack,Array pose){
        var run=Clip(knight,"Run");
        var slash=attack.clip;
        int samples=0;
        using(var w=new StreamWriter(Path.Combine(results,@"..\reverse.tsv"))){
            foreach(int hz in new[]{30,60,120,144})foreach(int face in new[]{-1,1})
            foreach(bool on in new[]{false,true})foreach(int seed in new[]{0,3,6,9}){
                live.Draw(sprite,mr,null,-1,0f);live.Dynamics=on;
                float dt=1f/hz;
                var forward=new Vector2(face*8f,0f);
                Set(run,seed,face>0);
                Check(live.Draw(sprite,mr,run,seed,0f,false,null,false,forward,face,dt),"seed run");
                attack.SetGear(false,face>0);
                for(int n=0;n<Mathf.CeilToInt(.095f*hz);n++){
                    float key=n*slash.fps/hz;int i=(int)key;
                    Set(slash,i,face>0);
                    Check(live.Draw(sprite,mr,slash,i,key-i,false,attack.group,false,forward,face,dt),"seed slash");
                }
                attack.Reset();
                for(int n=0;n<Mathf.CeilToInt(.15f*hz);n++){
                    float key=n*run.fps/hz;int i=(int)key;
                    Set(run,i,face<0);
                    Check(live.Draw(sprite,mr,run,i,key-i,false,null,false,-forward,-face,dt),"reverse run");
                    Sample608(null,null);
                    w.WriteLine(hz+"\t"+face+"\t"+(on?1:0)+"\t"+seed+"\t"+n+"\t"+lastBoot608+"\t"+
                        XY(Pivot608(pose,20))+"\t"+XY(Pivot608(pose,36)));
                    samples++;
                }
            }
        }
        Note("Reverse stride 64 paths, "+samples+" samples");
    }
    void VerifyFlow(tk2dSpriteAnimation knight){
        bool inspect=File.Exists(Path.Combine(results,@"..\flow-only.flag"));
        int priorW=W,priorH=H;
        if(inspect)ResetView(640,512);
        var groups=new Dictionary<int,HeroController.ConfigGroup>{{1,FakeGroup("Default")},{3,FakeGroup("Warrior")},
            {4,FakeGroup("Shaman")},{6,FakeGroup("Toolmaster")},{7,FakeGroup("Witch")},{8,FakeGroup("Seafarer")}};
        var tracks=SixTracks609(knight,groups);
        groups[2]=FakeGroup("Wanderer");groups[12]=FakeGroup("Scythe");
        var libs=Resources.FindObjectsOfTypeAll<tk2dSpriteAnimation>();
        foreach(int id in new[]{2,12}){
            string library="Hornet CrestWeapon "+(id==2?"Dagger":"Scythe")+" Anim";
            var lib=libs.First(x=>x&&x.name==library&&x.clips!=null&&x.clips.Any(c=>c!=null&&c.name=="UpSlash"));
            foreach(string name in new[]{"Slash","SlashAlt","UpSlash"})
                tracks.Add(new Track609{id=id.ToString(),name=name,group=groups[id],clip=Clip(lib,name)});
        }
        var pose=(Array)Field604(Field604(live,"bank"),"bones");
        // Each field is a clip, first body key, duration in milliseconds,
        // facing relative to start and vertical velocity. A denotes an air hit.
        string[][] scripts={
            new[]{"Airborne,0,265,1,12","AUpSlash,0,102,1,5","Airborne,6,187,1,-4","AUpSlash,0,150,1,-9","Fall,0,175,1,-13"},
            new[]{"Fall,0,118,1,-10","AUpSlash,0,206,1,-12","Land,0,190,1,0","Run,0,150,1,0"},
            new[]{"Double Jump,8,133,1,8","AUpSlash,0,95,1,6","Airborne,8,124,1,-6","ASlashAlt,0,132,1,-10","Land,0,162,1,0"},
            new[]{"SlashAlt,0,92,1,0","Run,0,190,1,0"},
            new[]{"Slash,0,100,1,0","Idle,0,190,1,0"},
            new[]{"SlashAlt,0,106,1,0","Slash,0,118,1,0","SlashAlt,0,120,1,0","Run,0,182,1,0"},
            new[]{"Slash,0,96,1,0","Run,0,42,1,0","SlashAlt,0,90,1,0","Idle,0,43,1,0","Run,0,183,1,0"},
            new[]{"SlashAlt,0,95,1,0","Run,0,150,-1,0","Slash,0,117,-1,0","Run,0,165,-1,0"},
            new[]{"ASlash,0,117,1,7","Airborne,5,106,-1,4","AUpSlash,0,126,-1,-4","Fall,1,175,-1,-8"},
            new[]{"AUpSlash,0,136,1,8","Airborne,5,48,1,3","ASlash,0,124,1,-4","Fall,1,190,1,-9"},
            new[]{"SlashAlt,0,156,1,0","Dash,0,127,1,0","Run,0,171,1,0"},
            new[]{"Airborne,0,600,1,13","Fall,0,201,1,-14","Land,0,180,1,0"},
            new[]{"Idle,0,72,1,0","Airborne,0,115,1,12","Airborne,3,88,-1,8","Airborne,5,110,1,0","Fall,0,162,-1,-10","Land,0,200,-1,0"},
            new[]{"Run,0,135,1,0","Airborne,0,234,1,11","Double Jump,0,760,1,8","Fall,0,201,1,-12"},
            new[]{"Sprint Air,0,173,1,9","Airborne,3,210,1,4","Air Dash,0,120,-1,0","Fall,0,224,-1,-8"},
            new[]{"Hop,0,260,1,6","Hop Land,0,176,1,0"},
            new[]{"Airborne,4,75,1,10","Airborne,6,100,-1,4","Airborne,6,106,1,-1","Fall,0,190,1,-10"},
            new[]{"Airborne,4,70,1,9","Fall,1,60,-1,-6","Airborne,6,40,1,1","Fall,0,171,-1,-8"},
            new[]{"Double Jump,0,710,1,7","Airborne,7,200,-1,0","Fall,1,194,-1,-11"}
        };
        var neutral=Clip(knight,"Land");
        Set(neutral,0,false);
        Check(live.Draw(sprite,mr,neutral,0,0f),"reference blade");
        Endpoints610(true);
        int cases=0,ticks=0,holds=0;
        using(var log=new StreamWriter(Path.Combine(results,@"..\flow.tsv"))){
          foreach(int crest in new[]{1,2,3,4,5,6,7,8,12,0}){
            var attacks=tracks.Where(x=>x.id==crest.ToString()).ToList();
            for(int path=crest==0?11:0;path<(crest==0?scripts.Length:11);path++){
              foreach(int hz in new[]{30,60,120,144})foreach(int face in new[]{-1,1})foreach(bool on in new[]{false,true}){
                live.Draw(sprite,mr,null,-1,0f);live.Dynamics=on;
                float dt=1f/hz;
                for(int step=0;step<scripts[path].Length;step++){
                    string[] d=scripts[path][step].Split(',');
                    bool airHit=d[0].StartsWith("AUp",StringComparison.Ordinal)||d[0].StartsWith("ASlash",StringComparison.Ordinal);
                    string name=airHit?d[0].Substring(1):d[0];
                    var target=attacks.FirstOrDefault(q=>q.name==name&&!q.Air);
                    var c=target==null?Clip(knight,name):target.clip;
                    int dir=face*int.Parse(d[3]);
                    if(target!=null)target.SetGear(false,dir>0);
                    bool air=airHit||name=="Fall"||name=="Airborne"||name=="Double Jump"||name=="Hop"||name=="Sprint Air"||name=="Air Dash";
                    float start=int.Parse(d[1]),v=int.Parse(d[4]);
                    int count=Math.Min(Mathf.CeilToInt(int.Parse(d[2])*.001f*hz-.0001f),
                        Mathf.CeilToInt((c.frames.Length-start)*hz/c.fps-.0001f));
                    Check(count>0,name+" empty");
                    string prefix=cases+"\t"+crest+"\t"+path+"\t"+hz+"\t"+face+"\t"+(on?1:0)+"\t"+step+"\t"+name+"\t"+dir+"\t";
                    for(int tick=0;tick<count;tick++){
                        float k=Mathf.Min(c.frames.Length-.001f,start+tick*c.fps/hz);
                        int i=(int)k;
                        float vx=dir*(name=="Idle"||name.EndsWith("Land")?0f:name.Contains("Dash")?20f:8f);
                        if(path==11)v=14f-30f*tick/hz;
                        var speed=new Vector2(vx,v);
                        Set(c,i,dir>0);
                        var group=target==null?null:target.group;
                        Check(live.Draw(sprite,mr,c,i,k-i,air,group,crest==5,speed,dir,dt),"missing "+prefix);
                        Check(live.MotionDirection==dir&&mr.forceRenderingOff&&live.LiveLayer.enabled,"direction "+prefix);
                        uint full=Sample608(null,null);
                        int[] tips=Endpoints610();
                        Vector3 ta=mesh608[tips[0]],tb=mesh608[tips[1]];
                        log.WriteLine(prefix+tick+"\t"+Round(k)+"\t"+full+"\t"+lastHand608+"\t"+lastBoot608+"\t"+XY(live.MotionHead)+"\t"+
                            XY(Pivot608(pose,22))+"\t"+XY(Pivot608(pose,23))+"\t"+XY(Pivot608(pose,38))+"\t"+XY(Pivot608(pose,25))+"\t"+
                            XY(new Vector2(ta.x*64f*dir,-ta.y*64f))+"\t"+XY(new Vector2(tb.x*64f*dir,-tb.y*64f))+"\t"+
                            XY(Pivot608(pose,12))+"\t"+XY(Pivot608(pose,13))+"\t"+XY(Pivot608(pose,28))+"\t"+XY(Pivot608(pose,29)));
                        if(tick==0||tick==count-1){
                            Check(live.Draw(sprite,mr,c,i,k-i,air,group,crest==5,speed,dir,dt)&&Sample608(null,null)==full,"hold "+prefix);
                            holds++;
                        }
                        if(inspect&&hz==60&&on&&face==1&&(crest==0||(crest==3&&path<9)||(crest==12&&path<2))&&
                           (tick==0||tick==count-1||tick%2==0)){
                            Read();Snapshot("flow-"+crest+"-"+path+"-"+step+"-"+tick);
                        }
                        ticks++;
                    }
                    if(target!=null)target.Reset();
                }
                cases++;
              }
            }
            Check(Title,"left title during flows");
          }
        }
        ReverseStride610(knight,tracks.First(q=>q.id=="1"&&q.name=="SlashAlt"&&!q.Air),pose);
        foreach(var group in groups.Values)Destroy(group.ActiveRoot);
        live.Draw(sprite,mr,null,-1,0f);live.Dynamics=true;
        maps608.Clear();flowMap.Clear();
        if(inspect)ResetView(priorW,priorH);
        Note("Flow "+cases+" paths, "+ticks+" ticks, "+holds+" holds");
    }
}
