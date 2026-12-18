// Title-only measurements. Sample the shipped post-projection mesh, including
// accessories, fingers, both weapon attachments and boot contact vertices.
using System;
using System.IO;
using System.Linq;
using System.Collections.Generic;
using UnityEngine;

public sealed partial class LapplandQA600 {
    static readonly int[] body608={3,4,5,6,7,12,13,22,23,25,28,29,38,15,16,20,31,32,36,40,58};
    readonly List<Vector3> mesh608=new List<Vector3>(1800);
    readonly Dictionary<object,byte[]> maps608=new Dictionary<object,byte[]>();
    byte[] Anchors608(object seg){
        byte[] map;
        if(maps608.TryGetValue(seg,out map))return map;
        var count=(byte[])Field604(seg,"count");
        var bind=(Array)Field604(seg,"binds");
        map=new byte[count.Length];
        int j=0;
        for(int i=0;i<count.Length;i++){
            for(int k=0;k<count[i];k++,j++){
                int b=(int)Field604(bind.GetValue(j),"bone");
                if((b>=22&&b<=26)||b==38||b==45||b==46)map[i]|=1;
                if(b==20||b==36)map[i]|=2;
            }
        }
        maps608.Add(seg,map);
        return map;
    }
    static uint Mix608(uint h,Vector3 p){
        Check(!float.IsNaN(p.x+p.y)&&!float.IsInfinity(p.x+p.y),"bad attack vertex");
        unchecked{return ((h^(uint)p.x.GetHashCode())*16777619u^(uint)p.y.GetHashCode())*16777619u;}
    }
    uint lastHand608,lastBoot608;
    uint Sample608(StreamWriter w,string prefix){
        var mesh=live.LiveLayer.GetComponent<MeshFilter>().sharedMesh;
        mesh.GetVertices(mesh608);
        byte[] map=Anchors608(Field604(live,"uploaded"));
        Check(mesh608.Count==map.Length&&map.Length>0,"incomplete attack mesh");
        uint full=2166136261u,grip=full,boot=full;
        int held=0,feet=0;
        for(int i=0;i<map.Length;i++){
            Vector3 v=mesh608[i];
            full=Mix608(full,v);
            if((map[i]&1)!=0){grip=Mix608(grip,v);held++;}
            if((map[i]&2)!=0){boot=Mix608(boot,v);feet++;}
        }
        lastHand608=grip;lastBoot608=boot;
        if(w==null)return full;
        w.Write(prefix+"\t"+full+"\t"+grip+"\t"+boot+"\t"+held+"\t"+feet+"\t"+XY(live.MotionHead));
        var pose=(Array)Field604(Field604(live,"bank"),"bones");
        foreach(int ix in body608){
            var q=pose.GetValue(ix);
            w.Write("\t"+Round((float)Field604(q,"x"))+"\t"+Round((float)Field604(q,"y"))+
                "\t"+Round((float)Field604(q,"c"))+"\t"+Round((float)Field604(q,"s")));
        }
        w.WriteLine();return full;
    }
    static Vector2 Pivot608(Array pose,int index){
        object q=pose.GetValue(index);
        return new Vector2((float)Field604(q,"x"),(float)Field604(q,"y"));
    }
    // Reuse the ordinary tk2d clock on a throwaway title actor. Start a new
    // action directly, as on a cancel; for the early exits take the closest
    // available whole display tick before the requested cut point.
    void AttackJoins608(tk2dSpriteAnimation knight,tk2dSpriteAnimation dagger,
        tk2dSpriteAnimation scythe,Dictionary<string,HeroController.ConfigGroup> groups){
        var anim=rig.GetComponent<tk2dSpriteAnimator>();
        if(!anim)anim=rig.AddComponent<tk2dSpriteAnimator>();
        int cases=0,ticks=0;
        bool inspect=File.Exists(Path.Combine(results,@"..\impact-only.flag"));
        var pose=(Array)Field604(Field604(live,"bank"),"bones");
        using(var pairs=new StreamWriter(Path.Combine(results,@"..\impact-pairs.tsv")))
        using(var w=new StreamWriter(Path.Combine(results,@"..\impact-joins.tsv"))){
          foreach(string id in new[]{"12","2"}){
            var lib=id=="12"?scythe:dagger;
            var g=groups[id];
            string[] source={"SlashAlt","Slash","SlashAlt","Slash","SlashAlt","SlashAlt","UpSlash","UpSlash",
                "SlashAlt","Slash","UpSlash","SlashAlt","Slash_Charged","Slash_Charged","Slash_Charged","SlashAlt"};
            string[] dest={"Slash","SlashAlt","Slash","SlashAlt","Run","Idle","Idle","Run",
                "Land","Land To Run","Airborne","Airborne","Run","SlashAlt","Land","Dash"};
            float[] cut=id=="12"?new[]{8f,8f,4.1f,4.2f,2.85f,2.85f,3.9f,3.9f,2.85f,2.52f,3.9f,2.85f,5.35f,7.4f,5.35f,2.85f}:
                                 new[]{5f,6f,1.96f,2.27f,.95f,.95f,2.05f,2.05f,.95f,1.08f,2.05f,.95f,7.26f,9.3f,7.26f,.95f};
            foreach(int hz in new[]{30,60,120,144})foreach(int face in new[]{-1,1})foreach(bool accents in new[]{false,true}){
                float dt=1f/hz;
                for(int path=0;path<source.Length;path++){
                    live.Draw(sprite,mr,null,-1,0);
                    live.Dynamics=accents;
                    bool air=(path>=8&&path<=11)||path==14;
                    Vector2 exit=Vector2.zero,incoming=Vector2.zero,last=Vector2.zero;
                    float peak=0f,total=0f;
                    uint grips=2166136261u,soles=grips,final=0;
                    string prefix=id+"\t"+hz+"\t"+face+"\t"+(accents?1:0)+"\t"+path+"\t"+source[path]+"\t"+dest[path];
                    for(int step=0;step<2;step++){
                        bool attack=step==0||dest[path].StartsWith("Slash",StringComparison.Ordinal);
                        string name=step==0?source[path]:dest[path];
                        anim.Stop();
                        anim.Library=attack?lib:knight;
                        var clip=Clip(anim.Library,name);
                        bool flying=attack?air:name=="Airborne";
                        float speed=name=="Idle"||name=="Land"?0f:name=="Dash"?20f:8f;
                        var v=new Vector2(face*speed,flying?-6f:0f);
                        float span=step==0?cut[path]:.135f*clip.fps;
                        int count=Mathf.Min(Mathf.CeilToInt(clip.frames.Length*hz/clip.fps),
                            Mathf.Max(1,Mathf.FloorToInt(span*hz/clip.fps+.001f)+1));
                        sprite.FlipX=face>0;
                        anim.PlayFrom(clip,0);
                        for(int tick=0;tick<count;tick++){
                            if(tick!=0)anim.UpdateAnimation(dt);
                            int i=anim.CurrentFrame;
                            float t=Mathf.Clamp01(anim.ClipTimeSeconds*clip.fps-i);
                            Check(live.Draw(sprite,mr,clip,i,t,flying,attack?g:null,false,v,face,dt),"attack cut "+prefix);
                            Check(mr.forceRenderingOff&&live.LiveLayer.enabled,"cut layer "+prefix);
                            var head=live.MotionHead;
                            final=Sample608(null,null);
                            pairs.WriteLine(cases+"\t"+step+"\t"+tick+"\t"+XY(Pivot608(pose,23)-Pivot608(pose,22))+
                                "\t"+XY(Pivot608(pose,25)-Pivot608(pose,38)));
                            if(attack)grips=unchecked((grips^lastHand608)*16777619u);
                            if(attack||!flying)soles=unchecked((soles^lastBoot608)*16777619u);
                            if(tick==0||tick==count-1){
                                Check(live.Draw(sprite,mr,clip,i,t,flying,attack?g:null,false,v,face,dt)&&
                                    final==Sample608(null,null),"held cut "+prefix);
                            }
                            if(inspect&&hz==60&&face<0&&accents&&(step==0?tick==count-1:tick==0||tick==1||tick==3||tick==6)){
                                Read();
                                Snapshot("attack-"+id+"-cut"+path+"-main-"+(step==0?0:tick+1)+"-0");
                            }
                            if(step==0)exit=head;
                            else if(tick==0)incoming=head;
                            else{
                                float dist=Vector2.Distance(last,head);total+=dist;peak=Mathf.Max(peak,dist);
                            }
                            last=head;ticks++;
                        }
                    }
                    w.WriteLine(prefix+"\t"+XY(exit)+"\t"+XY(incoming)+"\t"+XY(last)+"\t"+
                                Round(Vector2.Distance(exit,incoming))+"\t"+Round(peak)+"\t"+Round(total)+"\t"+grips+"\t"+soles+"\t"+final);
                    cases++;
                }
            }
          }
        }
        anim.Stop();anim.Library=knight;
        Note("Attack handoffs "+cases+" paths, "+ticks+" playback ticks");
    }
    // Check an equipped long needle on the same held subframe, with live
    // accents. Compare the actual hand and weapon vertices in both modes.
    void Needle608(tk2dSpriteAnimation lib,string[][] rows){
        var g=FakeGroup("Wanderer");
        var sources=new Dictionary<string,GameObject>();
        foreach(var row in rows)if(row[0]=="2"&&!sources.ContainsKey(row[5]))sources[row[5]]=Fixture(g,row);
        int count=0,changed=0,toggled=0;
        Vector2 needle=GlobalSettings.Gameplay.LongNeedleMultiplier;
        foreach(var d in rows){
            if(d[0]!="2")continue;
            var clip=Clip(lib,d[1]);int i=int.Parse(d[2]);
            var source=sources[d[5]];
            Vector3 basic=new Vector3(Number(d[6]),Number(d[7]),1);
            Vector2 scale=d[10]=="0"?Vector2.one:d[4]=="3"?new Vector2(needle.y,needle.x):needle;
            foreach(int face in new[]{-1,1}){
                live.Draw(sprite,mr,null,-1,0);
                bool air=d[3]=="air";
                var vel=new Vector2(face*8f,air?-6f:0f);
                Set(clip,i,face>0);
                uint normal=0,longer=0,accented=0;
                for(int step=0;step<5;step++){
                    live.Dynamics=step!=2;
                    source.transform.localScale=step==0||step==4?basic:new Vector3(basic.x*scale.x,basic.y*scale.y,1f);
                    Check(live.Draw(sprite,mr,clip,i,.5f,air,g,false,vel,face,1f/60),"held needle "+d[1]);
                    uint mesh=Sample608(null,null);
                    if(step==0)normal=lastHand608;
                    if(step==1){longer=lastHand608;accented=mesh;if(normal!=longer)changed++;}
                    if(step==2&&accented!=mesh)toggled++;
                    if(step==3)Check(mesh==accented,"toggle left stale vertices "+d[1]);
                    if(step>=2)Check(lastHand608==(step==4?normal:longer),"held grip shifted "+d[1]);
                }
                count++;
            }
        }
        Destroy(g.ActiveRoot);
        Check(changed>0,"missing long needle response");
        Note("Attack needle "+count+" held, "+changed+" extended, "+toggled+" live toggles");
    }
    void VerifyImpact(tk2dSpriteAnimation knight){
        var libs=Resources.FindObjectsOfTypeAll<tk2dSpriteAnimation>();
        var dagger=libs.First(x=>x&&x.name=="Hornet CrestWeapon Dagger Anim"&&x.clips!=null&&x.clips.Any(c=>c!=null&&c.name=="Wanderer Dash Attack"));
        var scythe=libs.First(x=>x&&x.name=="Hornet CrestWeapon Scythe Anim"&&x.clips!=null&&x.clips.Any(c=>c!=null&&c.name=="UpSlash"));
        var groups=new Dictionary<string,HeroController.ConfigGroup>{
            {"1",FakeGroup("Default")},{"2",FakeGroup("Wanderer")},{"12",FakeGroup("Scythe")}};
        var normal=File.ReadAllLines(Path.Combine(results,@"..\strikes.tsv")).Select(r=>r.Split('\t')).ToArray();
        var heavy=File.ReadAllLines(Path.Combine(results,@"..\reaper.tsv")).Select(r=>r.Split('\t')).ToArray();
        var rows=normal.Where(r=>r[2]=="0").Select(r=>new[]{r[0],r[1],r[3],r[0]=="1"?"Knight":"Dagger",r[4]})
            .Concat(heavy.Where(r=>r[1]=="0").Select(r=>new[]{"12",r[0],r[2],r[4],r[3]}));
        string file=Path.Combine(results,@"..\impact.tsv");
        int n=0,holds=0,cases=0;
        int width=W,height=H;
        ResetView(640,512);
        using(var w=new StreamWriter(file)){
          foreach(var d in rows){
            string id=d[0],name=d[1];
            var clip=Clip(d[3]=="Knight"?knight:d[3]=="Dagger"?dagger:scythe,name);
            var g=groups[id];
            bool air=d[2]=="air";
            string prefix=id+"\t"+name+"\t"+d[2]+"\t"+d[4]+"\t"+Round(clip.fps);
            cases++;
            for(int mode=0;mode<4;mode++){
                bool flip=(mode&1)!=0;
                float face=flip?1f:-1f;
                var vel=new Vector2(face*8f,air?-6f:0f);
                float dt=.25f/clip.fps;
                live.Draw(sprite,mr,null,-1,0);
                live.Dynamics=mode<2;
                for(int i=0;i<clip.frames.Length;i++){
                    Set(clip,i,flip);
                    for(int j=0;j<4;j++){
                        float t=.25f*j;
                        Check(live.Draw(sprite,mr,clip,i,t,air,g,false,vel,face,dt),"attack "+name);
                        Check(mr.forceRenderingOff&&live.LiveLayer.enabled,"layer "+name);
                        uint q=Sample608(w,prefix+"\t"+mode+"\t"+i+"\t"+j);n++;
                        if(j==2){
                            Check(live.Draw(sprite,mr,clip,i,t,air,g,false,vel,face,dt)&&q==Sample608(null,null),"drift "+name);
                            holds++;
                        }
                        if(mode==0&&id!="1"&&d[4]!="0"&&(j==0||j==2)&&
                           File.Exists(Path.Combine(results,@"..\impact-only.flag"))){
                            var pixels=Read();
                            Check(Area(pixels)>200,"blank "+name);
                            Snapshot("attack-"+id+"-"+name+"-"+d[2]+"-"+i+"-"+j);
                        }
                    }
                }
            }
          }
        }
        AttackJoins608(knight,dagger,scythe,groups);
        Needle608(dagger,normal);
        maps608.Clear();
        live.Dynamics=true;
        live.Draw(sprite,mr,null,-1,0);
        foreach(var g in groups.Values)Destroy(g.ActiveRoot);
        ResetView(width,height);
        Note("Attack accents "+cases+" paths, "+n+" mesh samples, "+holds+" holds");
    }
}
