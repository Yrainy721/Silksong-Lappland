// Title-scene only. The hero and all slash clocks below are inert test
// objects. Native effect pixels are read in memory and never exported.
using System;
using System.IO;
using System.Linq;
using System.Collections;
using System.Collections.Generic;
using System.Reflection;
using UnityEngine;

public sealed partial class LapplandQA600 {
    // The title loads the crest sprites and atlas, but not always its
    // charged animation controller. Reuse bundles owned by the game.
    static RuntimeAnimatorController FindChargeController(){
        const string asset="Assets/Animations/Hornet/Charge Slash Scythe.controller";
        const string file="animations_assets_shared.bundle";
        var existing=Resources.FindObjectsOfTypeAll<RuntimeAnimatorController>().FirstOrDefault(c=>c&&c.name=="Charge Slash Scythe");
        if(existing)return existing;
        foreach(var b in AssetBundle.GetAllLoadedAssetBundles()){
            if(!b||b.isStreamedSceneAssetBundle)continue;
            string key=b.GetAllAssetNames().FirstOrDefault(k=>k.EndsWith("/Charge Slash Scythe.controller",StringComparison.OrdinalIgnoreCase));
            if(key!=null)return b.LoadAsset<RuntimeAnimatorController>(key);
            if(b.name.EndsWith(file,StringComparison.OrdinalIgnoreCase)){
                return b.LoadAllAssets<RuntimeAnimatorController>().FirstOrDefault(c=>c&&c.name=="Charge Slash Scythe");
            }
        }
        var path=Path.Combine(Application.streamingAssetsPath,"aa/StandaloneWindows64/"+file);
        var bank=AssetBundle.LoadFromFile(path);
        Check(bank,"missing animations bundle");
        return bank.LoadAsset<RuntimeAnimatorController>(asset);
    }
    sealed class ReaperTarget {
        public GameObject node;
        public Vector3 basic,ratio;
        public PolygonCollider2D poly;
        public Renderer renderer;
        public tk2dSpriteAnimationClip effect;
        public tk2dSpriteAnimator clock;
        public Animator charge;
        public SpriteRenderer chargeRenderer;
        public ReaperTarget(HeroController.ConfigGroup group,string[] d,tk2dSpriteAnimation library){
            node=Inert(group.ActiveRoot.transform,d[6]);
            node.layer=29;
            var field=typeof(HeroController.ConfigGroup).GetField(d[5]);
            if(field!=null)field.SetValue(group,node);
            else Check(d[5]=="DownNew"||d[5]=="DashUpper","Reaper target "+d[5]);
            node.transform.localPosition=new Vector3(Number(d[7]),Number(d[8]),0);
            basic=new Vector3(Number(d[9]),Number(d[10]),1);
            node.transform.localScale=basic;
            node.transform.localRotation=Quaternion.Euler(0,0,Number(d[11])*Mathf.Rad2Deg);
            var needle=GlobalSettings.Gameplay.LongNeedleMultiplier;
            ratio=d[12]=="override"?new Vector3(Number(d[13]),Number(d[14]),1):
                d[12]=="needle"?(d[3]=="3"?new Vector3(needle.y,needle.x,1):new Vector3(needle.x,needle.y,1)):Vector3.one;
            if(d[12]=="charge"){
                chargeRenderer=node.AddComponent<SpriteRenderer>();renderer=chargeRenderer;
                foreach(string name in new[]{"slash 01","slash 02","slash behind"})Inert(node.transform,name);
                var ctrl=FindChargeController();
                Check(ctrl,"missing Reaper charged Animator");
                charge=node.AddComponent<Animator>();
                charge.fireEvents=false;
                charge.runtimeAnimatorController=ctrl;
                charge.cullingMode=AnimatorCullingMode.AlwaysAnimate;
                charge.speed=0f;
                charge.Rebind();charge.Update(0f);
            }else{
                poly=Polygon(node,30f);
                effect=Clip(library,d[15]);
                Check(Mathf.Abs(effect.fps-Number(d[16]))<.01f,"effect rate "+d[15]);
                var f=effect.frames[0];
                tk2dSprite.AddComponent(node,f.spriteCollection,f.spriteId);
                clock=node.AddComponent<tk2dSpriteAnimator>();clock.Library=library;
                renderer=node.GetComponent<MeshRenderer>();
            }
            Hide();
        }
        public void Hide(){
            if(clock)clock.Stop();
            renderer.enabled=false;
            if(poly)poly.enabled=false;
            node.transform.localScale=basic;
        }
        public void Size(bool longer){
            if(poly)poly.enabled=true;
            node.transform.localScale=longer?Vector3.Scale(basic,ratio):basic;
        }
        public void Seek(int frame,float fraction){
            renderer.enabled=true;
            float t=frame+fraction;
            if(charge){
                charge.Play(0,0,t/6f);charge.Update(0f);
                Check(chargeRenderer.sprite&&chargeRenderer.sprite.name=="attack_charge_slash_effect_scythe"+(frame+2).ToString("D4"),
                    "charge frame "+frame+" got "+(chargeRenderer.sprite?chargeRenderer.sprite.name:"null"));
            }else{
                clock.Stop();clock.PlayFrom(effect,0);
                clock.UpdateAnimation(t/effect.fps);
                Check(clock.CurrentFrame==frame,"trail frame "+effect.name+" "+frame+" got "+clock.CurrentFrame);
            }
        }
    }
    // Read actual submitted triangle coordinates, not the requested target.
    readonly List<Vector3> points604=new List<Vector3>(1500);
    static object Field604(object owner,string name){
        return owner.GetType().GetField(name,BindingFlags.Instance|BindingFlags.NonPublic|BindingFlags.Public).GetValue(owner);
    }
    Vector2[] WeaponPixels(bool flip){
        var seg=Field604(live,"uploaded");
        var sword=Field604(seg,"reaper");
        Check(sword!=null,"weapon not selected");
        var geometry=live.LiveLayer.GetComponent<MeshFilter>().sharedMesh;
        geometry.GetVertices(points604);
        object[] buffer={points604.ToArray()};
        var result=new Vector2[2];
        for(int j=0;j<2;j++){
            var p=(Vector3)sword.GetType().GetMethod(j==0?"Tip":"Grip").Invoke(sword,buffer);
            result[j]=new Vector2((flip?64f:-64f)*p.x,-64f*p.y);
        }
        return result;
    }
    static string XY(Vector2 p){return Round(p.x)+"\t"+Round(p.y);}
    static int ReadLight(Color32[] pixels,Color32[] light){
        int lit=0;
        for(int i=0;i<pixels.Length;i++){
            var p=pixels[i];
            if(p.a>=100||p.r>=100||p.g>=100||p.b>=100){light[i].a=255;lit++;}
            else light[i].a=0;
        }
        return lit;
    }
    IEnumerator VerifyReaper(tk2dSpriteAnimation knight){
        var library=Resources.FindObjectsOfTypeAll<tk2dSpriteAnimation>().First(q=>q&&q.name=="Hornet CrestWeapon Scythe Anim"&&q.clips!=null&&q.clips.Any(c=>c!=null&&c.name=="UpSlash"));
        var group=FakeGroup("Scythe");
        var root=group.ActiveRoot.transform;root.position=rig.transform.position;
        var tool=GlobalSettings.Gameplay.LongNeedleTool;
        Check(tool&&tool.name=="Longneedle","wrong Longneedle tool");
        var rows=File.ReadAllLines(Path.Combine(results,@"..\reaper.tsv")).Select(s=>s.Split('\t')).ToArray();
        var targets=new Dictionary<string,ReaperTarget>();
        foreach(var d in rows.Where(r=>r[3]!="0")){
            if(!targets.ContainsKey(d[5]))targets.Add(d[5],new ReaperTarget(group,d,library));
        }
        Check(targets.Count==9,"Reaper attack count");
        ResetView(896,704);
        var light=new Color32[W*H];
        int keys=0,n=0,clockTicks=0,ghosts=0,missing=0,tips=0,litMiss=0,off=0,maxGap=0;
        var anim=rig.GetComponent<tk2dSpriteAnimator>();
        Note("Reaper ready "+targets.Count+" attacks, tool "+tool.name);
        using(var writer=new StreamWriter(Path.Combine(results,@"..\reaper-keys.tsv"))){
          writer.AutoFlush=true;
          foreach(var d in rows){
            Check(Title,"left title");
            string name=d[0],q=d[2],label="12-"+name+"-"+d[1]+"-"+q;
            var clip=Clip(d[4]=="Knight"?knight:library,name);
            Check(Mathf.Abs(clip.fps-Number(d[18]))<.01f,"body fps "+name);
            int i=int.Parse(d[1]);bool air=q=="air";
            var target=d[3]=="0"?null:targets[d[5]];
            if(i==0&&!air){
                anim.Stop();anim.Library=d[4]=="Knight"?knight:library;anim.PlayFrom(clip,0);
                int end=Mathf.CeilToInt(clip.frames.Length*60f/clip.fps);
                if(clip.wrapMode!=tk2dSpriteAnimationClip.WrapMode.Once)end*=2;
                for(int j=0;j<end;j++){
                    if(j>0)anim.UpdateAnimation(1f/60f);
                    Check(live.Follow(sprite,mr,anim,false,group),"Reaper clock "+name+" "+j);
                    clockTicks++;
                }
                anim.Stop();
            }
            for(int orient=0;orient<2;orient++){
                bool flip=orient!=0;
                Set(clip,i,flip);
                if(target!=null)target.Size(false);
                Check(live.Draw(sprite,mr,clip,i,0,air,group),"Reaper key "+label);
                Check(mr.forceRenderingOff&&live.LiveLayer.enabled,"Reaper layer "+label);
                var orig=Read();
                if(!flip)Snapshot(label+"-key");
                var p=target!=null?WeaponPixels(flip):new Vector2[2];
                Check(live.Draw(sprite,mr,clip,i,.5f,air,group),"Reaper mid "+label);
                var mid=Read();if(!flip)Snapshot(label+"-mid");
                if(target!=null)target.Size(true);
                Check(live.Draw(sprite,mr,clip,i,0,air,group),"Reaper long "+label);
                var plus=Read();if(!flip&&target!=null)Snapshot(label+"-long");
                var b=target!=null?WeaponPixels(flip):new Vector2[2];
                if(target!=null){
                    target.Size(false);
                    Check(live.Draw(sprite,mr,clip,i,0,air,group),"Reaper restored "+label);
                    if(Stats(orig,orig,Read()).Split('\t')[4]!="0")ghosts++;
                    target.Hide();tips++;
                }
                if(Edge(orig)+Edge(mid)+Edge(plus)!=0)missing++;
                writer.WriteLine(label+"\t"+orient+"\t"+Area(orig)+"\t"+Area(mid)+"\t"+Area(plus)+"\t"+
                    XY(p[0])+"\t"+XY(p[1])+"\t"+XY(b[0])+"\t"+XY(b[1])+"\t"+
                    (target==null?0:Gap(orig,p[0].x,p[0].y,flip))+"\t"+(target==null?0:Gap(plus,b[0].x,b[0].y,flip)));
                keys++;
            }
            if(keys%28==0)yield return null;
          }
        }
        Note("Reaper keys "+keys+" tips "+tips+" clock "+clockTicks+" clipped "+missing+" stale "+ghosts);
        using(var writer=new StreamWriter(Path.Combine(results,@"..\reaper-effects.tsv"))){
          writer.AutoFlush=true;
          foreach(var d in rows.Where(r=>r[1]=="0"&&r[3]!="0")){
            var target=targets[d[5]];
            var body=Clip(d[4]=="Knight"?knight:library,d[0]);
            bool air=d[2]=="air";
            int seen=0;
            foreach(string frame in d[17].Split(',')){
              int tick=int.Parse(frame);
              for(int orientation=0;orientation<2;orientation++)for(int gear=0;gear<2;gear++){
                Check(Title,"left title");
                bool flip=orientation==1;
                root.localScale=new Vector3(flip?-1:1,1,1);
                target.Size(gear==1);
                target.Seek(tick,.4f);
                cam.cullingMask=1<<29;
                int lit=ReadLight(Read(),light);
                cam.cullingMask=1<<28;
                if(lit<32)litMiss++;
                foreach(float u in new[]{.025f,.25f,.5f,.75f,.975f}){
                    target.Seek(tick,u);
                    // Different offsets deliberately hold the player back or
                    // move it ahead by part of a cell. Only the test rig moves.
                    float tickBody=(tick+u)*body.fps/Number(d[16])+(d[3]=="9"?4f:0f);
                    float skew=u==.25f?-.23f:u==.75f?.18f:0f;
                    float raw=Mathf.Clamp(tickBody+skew,0f,body.frames.Length-.0001f);
                    int i=(int)raw;Set(body,i,flip);
                    Check(live.Draw(sprite,mr,body,i,raw-i,air,group,false,new Vector2(flip?8f:-8f,air?-6f:0f),
                       flip?1f:-1f,1f/60f),"Reaper contact "+d[0]);
                    var p=WeaponPixels(flip);
                    var pic=Read();
                    int inkGap=Gap(light,p[0].x,p[0].y,flip);
                    int meshGap=Gap(pic,p[0].x,p[0].y,flip);
                    if(!flip&&u==.5f)Snapshot("12-"+d[0]+"-"+tick+"-"+d[2]+"-contact"+gear);
                    if(inkGap>9||meshGap>9)off++;
                    maxGap=Math.Max(inkGap,maxGap);
                    writer.WriteLine(d[0]+"\t"+d[2]+"\t"+tick+"\t"+Round(u)+"\t"+orientation+"\t"+gear+"\t"+Round(skew)+"\t"+
                      XY(p[0])+"\t"+XY(p[1])+"\t"+lit+"\t"+inkGap+"\t"+meshGap);
                    n++;seen++;
                }
                if(n%40==0)yield return null;
              }
            }
            target.Hide();
            root.localScale=Vector3.one;
            Note("Reaper trace "+d[0]+" "+d[2]+" "+seen+" measured, cumulative outliers "+off);
          }
        }
        Note("Reaper effects "+n+" missing "+litMiss+" off "+off+" maxSquared "+maxGap);
        live.LiveEnabled=false;
        Check(!mr.forceRenderingOff&&!live.LiveLayer.enabled,"reaper toggle");
        live.LiveEnabled=true;anim.Stop();anim.Library=knight;
        live.Draw(sprite,mr,null,-1,0);Destroy(group.ActiveRoot);
        Check(keys==rows.Length*2&&tips>150&&clockTicks>200&&ghosts==0&&missing==0,"Reaper key regression");
        Check(n>700&&litMiss==0&&off==0,"Reaper effect registration");
    }
}
