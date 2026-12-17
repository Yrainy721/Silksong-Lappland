// Isolated title probe only. Never include this assembly in the installed mod.
using System;
using System.IO;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using BepInEx;
using UnityEngine;
using UnityEngine.SceneManagement;

[BepInPlugin("local.lappland.qa.live","Lappland Live Test","0.6.4")]
[BepInDependency("local.lappland.motionlive")]
[BepInDependency("local.lappland.air")]
public sealed partial class LapplandQA600 : BaseUnityPlugin {
    static string Home {get{return Path.GetDirectoryName(Application.dataPath);}}
    static bool Title {get{return SceneManager.GetActiveScene().name=="Menu_Title";}}
    static int W=640,H=480;
    readonly List<string> log=new List<string>();
    Camera cam;
    RenderTexture rt;
    Texture2D tex;
    GameObject rig;
    tk2dSprite sprite;
    MeshRenderer mr;
    LapplandMotionLive live;
    string results;
    void Note(string s){
        log.Add(s);
        File.WriteAllLines(Path.Combine(Home,"LapplandQA.log"),log.ToArray());
        Logger.LogInfo(s);
    }
    static void Check(bool value,string label){if(!value)throw new Exception(label);}
    void Set(tk2dSpriteAnimationClip clip,int i,bool flip){
        var f=clip.frames[i];
        if(!sprite)sprite=tk2dSprite.AddComponent(rig,f.spriteCollection,f.spriteId);
        else sprite.SetSprite(f.spriteCollection,f.spriteId);
        sprite.FlipX=flip;
        mr=rig.GetComponent<MeshRenderer>();
    }
    // No comparison holds more than four simultaneous frames. Reuse
    // buffers even when the game suppresses GC during startup.
    readonly Color32[][] buffers=new Color32[8][];
    int captures;
    Color32[] Read(){
        RenderTexture previous=RenderTexture.active;
        cam.Render();
        RenderTexture.active=rt;
        tex.ReadPixels(new Rect(0,0,W,H),0,0,false);
        RenderTexture.active=previous;
        int slot=captures++%buffers.Length;
        if(buffers[slot]==null||buffers[slot].Length!=W*H)buffers[slot]=new Color32[W*H];
        tex.GetRawTextureData<Color32>().CopyTo(buffers[slot]);
        return buffers[slot];
    }
    void Snapshot(string name){
        File.WriteAllBytes(Path.Combine(results,name+".png"),ImageConversion.EncodeToPNG(tex));
    }
    static int Area(Color32[] pixels){
        int n=0;
        for(int i=0;i<pixels.Length;i++)if(pixels[i].a>=100)n++;
        return n;
    }
    static string Stats(Color32[] a,Color32[] b,Color32[] mid){
        int first=0,second=0,common=0,error=0,delta=0,edge=0;
        for(int i=0;i<b.Length;i++){
            Color32 p=a[i],q=b[i],m=mid[i];
            if(p.a>=100)first++;
            if(q.a>=100)second++;
            if(p.a>=100&&q.a>=100){
                common++;
                error+=Math.Abs(p.r-q.r)+Math.Abs(p.g-q.g)+Math.Abs(p.b-q.b);
            }
            if(q.a!=m.a||q.r!=m.r||q.g!=m.g||q.b!=m.b)delta++;
            if((q.a>20||m.a>20)&&(i<W||i>=W*(H-1)||i%W==0||i%W==W-1))edge++;
        }
        return String.Join("\t",new[]{first.ToString(),second.ToString(),common.ToString(),error.ToString(),delta.ToString(),Area(mid).ToString(),edge.ToString()});
    }
    // Replay an actual tk2d player, including repeated sprites, loops,
    // fractional timing and one-shot endings. No HeroController is spawned.
    void VerifyPlayback(tk2dSpriteAnimation lib,string[] names,tk2dSpriteAnimator anim){
        int count=0,misses=0;
        foreach(string name in names.Skip(1)){
            var clip=lib.clips.First(x=>x!=null&&x.name==name);
            anim.Stop();
            anim.PlayFrom(clip,0);
            int steps=Mathf.CeilToInt(60f*clip.frames.Length/clip.fps);
            if(clip.wrapMode!=tk2dSpriteAnimationClip.WrapMode.Once)steps+=Math.Min(42,steps);
            for(int s=0;s<steps;s++){
                if(s!=0)anim.UpdateAnimation(1f/60f);
                count++;
                if(!live.Follow(sprite,mr,anim)){
                    if(misses++<12)Note("Playback miss "+name+" step "+s+" sprite "+sprite.CurrentSprite.name+" frame "+anim.CurrentFrame);
                }
            }
        }
        Note("Player clock "+count+" updates, misses "+misses);
        anim.Stop();
        live.Draw(sprite,mr,null,-1,0);
        Check(misses==0,"playback misses "+misses);
    }
    void VerifyAir(tk2dSpriteAnimation lib,StreamWriter writer){
        var air=Resources.FindObjectsOfTypeAll<LapplandAir>().First(x=>x);
        int count=0;
        foreach(string name in new[]{"Harpoon Antic","Harpoon Catch","Harpoon Catch Back"}){
            var c=lib.clips.First(x=>x!=null&&x.name==name);
            for(int i=0;i<c.frames.Length;i++)for(int side=0;side<2;side++){
                live.Draw(sprite,mr,null,-1,0);
                Set(c,i,side==1);
                Check(air.Draw(sprite,mr,true),"air variant "+name);
                var reference=Read();
                Check(live.Draw(sprite,mr,c,i,0,true),"clawline");
                var key=Read();
                Check(live.Draw(sprite,mr,c,i,.5f,true),"clawline middle");
                writer.WriteLine(name+" [air]\t"+i+"\t"+side+"\t"+Stats(reference,key,Read()));
                live.LiveEnabled=false;
                Check(!mr.forceRenderingOff&&!live.LiveLayer.enabled,"toggle visibility");
                var back=Read();
                Check(Stats(reference,back,back).Split('\t')[4]=="0","fallback changed");
                live.LiveEnabled=true;
                air.Draw(sprite,mr,false);
                count++;
            }
        }
        Note("Clawline and live toggle "+count+" OK");
        var sprint=lib.clips.First(x=>x!=null&&x.name=="Sprint Air");
        count=0;
        foreach(var name in new[]{"Airborne","Fall"}){
            var c=lib.clips.First(x=>x!=null&&x.name==name);
            foreach(var start in name=="Fall"?new[]{0}:new[]{0,3,7,9})for(int side=0;side<2;side++){
                Set(sprint,0,side==1);
                air.Draw(sprite,mr,true);
                Check(live.Draw(sprite,mr,sprint,0,.7f,true),"sprint");
                for(int n=0;n<3;n++){
                    Set(c,start+n,side==1);
                    Check(air.Draw(sprite,mr,true),"air exit "+name+" "+(start+n));
                    live.LiveLayer.enabled=false;mr.forceRenderingOff=false;
                    var reference=Read();
                    Check(live.Draw(sprite,mr,c,start+n,0,true)&&live.ReturnPhase==n,"exit "+n);
                    var key=Read();
                    for(int rep=0;rep<2;rep++)Check(live.Draw(sprite,mr,c,start+n,.5f,true)&&live.ReturnPhase==n,"held exit "+n);
                    writer.WriteLine(name+" [exit "+start+"]\t"+(start+n)+"\t"+side+"\t"+Stats(reference,key,Read()));
                    count++;
                }
                live.Draw(sprite,mr,null,-1,0);air.Draw(sprite,mr,false);
            }
        }
        Note("Sprint returns "+count+" OK");
    }
    void VerifyClock(tk2dSpriteAnimation lib,string[] names) {
        var anim=rig.AddComponent<tk2dSpriteAnimator>();
        anim.Library=lib;
        var clip=lib.clips.First(x=>x!=null&&x.name=="Run");
        anim.PlayFrom(clip,0);
        anim.UpdateAnimation(.45f/clip.fps);
        Note("Clock "+anim.CurrentFrame+" "+anim.ClipTimeSeconds+" "+sprite.CurrentSprite.name+" "+sprite.scale);
        Check(live.Follow(sprite,mr,anim),"game clock route");
        var sample=Read();
        Check(live.Follow(sprite,mr,anim),"repeat sample");
        var held=Read();
        Check(Stats(sample,held,held).Split('\t')[3]=="0"&&Area(sample)==Area(held),"held sample moved");
        anim.UpdateAnimation(.4f/clip.fps);
        Check(live.Follow(sprite,mr,anim),"second step");
        Check(Stats(sample,held,Read()).Split('\t')[4]!="0","frame did not interpolate");
        anim.Stop();
        var attack=lib.clips.First(x=>x!=null&&x.name=="Slash");
        Set(attack,0,false);
        Check(!live.Draw(sprite,mr,attack,0,0)&&!mr.forceRenderingOff&&!live.LiveLayer.enabled,"attack fallback");
        Check(Area(Read())>100,"invisible fallback");
        Set(clip,0,false);
        var block=new MaterialPropertyBlock();block.SetFloat("_FlashAmount",.27f);mr.SetPropertyBlock(block);
        Check(live.Draw(sprite,mr,clip,0,0),"flash check");
        live.LiveLayer.GetPropertyBlock(block);
        Check(Mathf.Abs(block.GetFloat("_FlashAmount")-.27f)<.001f,"missing flash");
        Check(!live.Draw(sprite,mr,clip,1,.1f),"mismatched cell");
        mr.GetPropertyBlock(block);
        Check(Mathf.Abs(block.GetFloat("_FlashAmount")-.27f)<.001f&&!mr.forceRenderingOff,"flash lost");
        mr.SetPropertyBlock(null);
        foreach(string name in new[]{"Idle","Double Jump","Sprint Air","Walk","Air Dash"}){
            var c=lib.clips.First(x=>x!=null&&x.name==name);
            var timer=System.Diagnostics.Stopwatch.StartNew();
            const int cycles=300;
            for(int i=0;i<cycles;i++){
                if(i%5==0)Set(c,(i/5)%c.frames.Length,false);
                Check(live.Draw(sprite,mr,c,(i/5)%c.frames.Length,(i%5)*.2f),"benchmark");
            }
            Note("Cost "+name+" "+(timer.Elapsed.TotalMilliseconds/cycles).ToString("F4")+" ms including SetSprite every fifth call");
        }
        Note("Clock, hold, movement, attack, mismatch and flash OK");
        VerifyPlayback(lib,names,anim);
    }
    IEnumerator Test(){
        while(!Title)yield return null;
        yield return new WaitForSecondsRealtime(4f);
        for(int i=0;i<80;i++)yield return null;
        live=LapplandMotionLive.Instance;
        string packs=Path.Combine(Home,@"BepInEx\config\Stitchwork\packs.txt");
        if(File.ReadAllLines(packs).Any(x=>x.StartsWith("+")&&x.Contains("Lappland_ElegantOmen"))){
            Check(live&&!live.Ready&&!live.LiveLayer,"wrong outfit activated");
            File.WriteAllText(Path.Combine(Home,"Live600.tsv"),"inactive");
            Note("Other outfit inactive");
            Note("TEST Finished");
            yield break;
        }
        Check(live&&live.Ready,"not ready");
        string file=Path.Combine(Home,"Live600.txt");
        var lines=File.ReadAllLines(file);
        results=lines[0];
        var lib=Resources.FindObjectsOfTypeAll<tk2dSpriteAnimation>().First(x=>x&&x.name=="Knight"&&x.clips!=null&&x.clips.Any(c=>c!=null&&c.name=="Sprint Air"));
        rig=new GameObject("Lappland QA Live");rig.layer=28;rig.transform.position=new Vector3(16000,16000,0);
        cam=new GameObject("Lappland QA Camera").AddComponent<Camera>();cam.enabled=false;
        cam.transform.position=rig.transform.position+Vector3.back*10;
        cam.clearFlags=CameraClearFlags.SolidColor;cam.backgroundColor=Color.clear;
        cam.cullingMask=1<<28;cam.orthographic=true;cam.orthographicSize=H/128f;cam.allowMSAA=false;cam.allowHDR=false;
        rt=RenderTexture.GetTemporary(W,H,16,RenderTextureFormat.ARGB32);
        tex=new Texture2D(W,H,TextureFormat.RGBA32,false);cam.targetTexture=rt;
        int total=0,miss=0;
        using(var writer=new StreamWriter(Path.Combine(Home,"Live600.tsv"))){
            writer.AutoFlush=true;
            foreach(var name in lines.Skip(1)){
                if(!Title)throw new Exception("Left title");
                var c=lib.clips.FirstOrDefault(x=>x!=null&&x.name==name);
                Check(c!=null,"missing clip "+name);
                for(int i=0;i<c.frames.Length;i++){
                    for(int side=0;side<2;side++){
                        Set(c,i,side==1);
                        live.Draw(sprite,mr,null,-1,0);
                        var reference=Read();
                        if(total==0)Note("Native "+sprite.CurrentSprite.name+" "+sprite.scale+" "+mr.sharedMaterial.shader.name+" "+sprite.VertexColor);
                        bool snap=side==0&&(i==0||i==c.frames.Length/2||name=="Double Jump"||name=="Sprint"||name=="Run");
                        string id=name+"-"+i;
                        if(snap)Snapshot(id+"-ref");
                        total++;
                        if(!live.Draw(sprite,mr,c,i,0)){
                            if(miss++<20)Note("Miss "+name+" "+i+" "+sprite.CurrentSprite.name);
                            writer.WriteLine(name+"\t"+i+"\t"+side+"\tmiss\t"+sprite.CurrentSprite.name);continue;
                        }
                        Check(mr.forceRenderingOff&&live.LiveLayer.enabled,"source not hidden");
                        var key=Read();
                        if(snap)Snapshot(id+"-key");
                        Check(live.Draw(sprite,mr,c,i,.5f),"mid");
                        var mid=Read();
                        if(snap)Snapshot(id+"-mid");
                        writer.WriteLine(name+"\t"+i+"\t"+side+"\t"+Stats(reference,key,mid));
                    }
                }
                if(total%10==0)yield return null;
            }
            Note("Summary "+total+" samples, misses "+miss);
            Check(miss==0,"missing poses");
            VerifyAir(lib,writer);
        }
        VerifyClock(lib,lines);
        var reaper=VerifyReaper(lib);
        while(reaper.MoveNext())yield return reaper.Current;
        var attacks=VerifyAttacks(lib);
        while(attacks.MoveNext())yield return attacks.Current;
        var crests=VerifyCrests(lib);
        while(crests.MoveNext())yield return crests.Current;
        var weapons=VerifyWeapons(lib);
        while(weapons.MoveNext())yield return weapons.Current;
        live.Draw(sprite,mr,null,-1,0);
        cam.targetTexture=null;Destroy(cam.gameObject);Destroy(rig);Destroy(tex);RenderTexture.ReleaseTemporary(rt);
        Note("TEST Finished");
    }
    IEnumerator Start(){
        if(!File.Exists(Path.Combine(Home,"LapplandQA.enabled"))||!Application.isBatchMode||!Path.GetFileName(Home).StartsWith("QA-Lappland-"))yield break;
        Note("TEST Start");
        var test=Test();
        while(true){
            try{if(!test.MoveNext())break;}
            catch(Exception e){Note("TEST Fail "+e);yield break;}
            yield return test.Current;
        }
    }
}
