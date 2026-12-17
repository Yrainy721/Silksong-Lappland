// Isolated title-scene verification, never packaged in the live DLL.
using System;
using System.IO;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;

public sealed partial class LapplandQA600 {
    static int Equipped(string id){
        return id=="9"||id=="10"?6:id=="11"?7:int.Parse(id);
    }
    static GameObject Inert(Transform parent,string name){
        var obj=new GameObject(name);obj.transform.SetParent(parent,false);
        return obj;
    }
    static PolygonCollider2D Polygon(GameObject obj,float reach){
        var p=obj.AddComponent<PolygonCollider2D>();
        p.isTrigger=true;
        p.points=new[]{new Vector2(-reach/64f,0),new Vector2(0,.12f),Vector2.zero};
        return p;
    }
    sealed class Target {
        public GameObject owner;
        public PolygonCollider2D a,b;
        public Vector3 initial;
        public Target(HeroController.ConfigGroup group,string[] row){
            var parent=group.ActiveRoot.transform;
            string refName=row[6];
            bool nested=refName=="Dash1"||refName=="Dash2";
            if(nested){
                if(!group.DashStab){
                    group.DashStab=Inert(parent,"Dash Stab Parent");
                    group.DashStab.transform.localPosition=new Vector3(Number(row[25]),Number(row[26]),0);
                    group.DashStab.transform.localScale=new Vector3(Number(row[27]),Number(row[28]),1);
                }
                parent=group.DashStab.transform;
            }
            owner=Inert(parent,row[5]);
            var field=typeof(HeroController.ConfigGroup).GetField(refName);
            if(!nested&&field!=null&&row[0]!="8")field.SetValue(group,owner);
            if(row[0]=="8"&&field!=null&&refName!="DashStab")field.SetValue(group,owner);
            if(row[12]=="charge"){
                initial=Vector3.one;
                var obj=owner;
                if(row[0]=="6"){
                    var carrier=Inert(owner.transform,"damager");
                    // A stopper is deliberately longer than the front edge.
                    // It must never count toward the displayed reach.
                    Polygon(Inert(carrier.transform,"dash stopper"),545f);
                    obj=Inert(carrier.transform,"damager front");
                }else obj=Inert(owner.transform,row[0]=="7"?"damager 01":"slash 01");
                a=Polygon(obj,Number(row[23]));
                if(row[0]=="7")b=Polygon(Inert(owner.transform,"damager 02"),Number(row[24]));
            }else{
                owner.transform.localPosition=new Vector3(Number(row[8]),Number(row[9]),0);
                initial=new Vector3(Number(row[10]),Number(row[11]),1);
                a=Polygon(owner,24);
            }
            owner.transform.localScale=initial;
            a.enabled=false;if(b)b.enabled=false;
        }
        public void Reset(){
            owner.transform.localScale=initial;
            a.enabled=false;
            if(b)b.enabled=false;
        }
        public void Enable(bool second){
            a.enabled=!second||!b;
            if(b)b.enabled=second;
        }
    }
    IEnumerator VerifyWeapons(tk2dSpriteAnimation knight){
        var libs=Resources.FindObjectsOfTypeAll<tk2dSpriteAnimation>();
        var rows=File.ReadAllLines(Path.Combine(results,@"..\weapons.tsv")).Select(s=>s.Split('\t')).ToArray();
        var library=new Dictionary<string,tk2dSpriteAnimation>();
        library["Knight"]=knight;
        foreach(string name in rows.Select(d=>d[7]).Distinct().Where(s=>s!="Knight")){
            var lib=libs.FirstOrDefault(x=>x&&x.name==name&&x.clips!=null&&x.clips.Any(c=>c!=null&&c.name=="Slash"));
            Check(lib,"missing "+name);library[name]=lib;
        }
        var roots=new Dictionary<int,HeroController.ConfigGroup>{
            {6,FakeGroup("Toolmaster")},{7,FakeGroup("Witch")},{8,FakeGroup("Seafarer")}};
        var unknown=FakeGroup("Unknown");
        var targets=new Dictionary<string,Target>();
        foreach(var row in rows){
            string key=row[0]+"/"+row[4];
            if(row[4]=="0"||targets.ContainsKey(key))continue;
            targets.Add(key,new Target(roots[Equipped(row[0])],row));
        }
        int total=0,extended=0,grips=0,anonymous=0,charging=0,clock=0;
        int misses=0;
        foreach(var row in rows.Where(d=>d[3]=="main")){
            var c=Clip(library[row[7]],row[1]);
            int i=int.Parse(row[2]);Set(c,i,false);
            if(!live.Draw(sprite,mr,c,i,0,false,roots[Equipped(row[0])])){
                if(misses++<15)Note("Missing "+row[0]+" "+row[1]+" "+i+" actual "+sprite.CurrentSprite.name);
            }
        }
        Check(misses==0,"unmatched weapon slots "+misses);
        ResetView(1088,736);
        Vector2 tool=GlobalSettings.Gameplay.LongNeedleMultiplier;
        var anim=rig.GetComponent<tk2dSpriteAnimator>();
        using(var output=new StreamWriter(Path.Combine(results,@"..\weapon-pixels.tsv"))){
          output.AutoFlush=true;
          foreach(var d in rows){
            if(!Title)throw new Exception("Left title");
            string name=d[1],key=string.Join("-",d.Take(4).ToArray());
            var group=roots[Equipped(d[0])];
            var clip=Clip(library[d[7]],name);
            int i=int.Parse(d[2]);bool air=d[3]=="air",charge=d[12]=="charge";
            var target=d[4]=="0"?null:targets[d[0]+"/"+d[4]];
            var factor=d[12]=="override"?new Vector2(Number(d[13]),Number(d[14])):
                d[12]=="needle"?(d[4]=="3"?new Vector2(tool.y,tool.x):tool):
                charge?new Vector2(1.07f,1f):Vector2.one;
            float x=Number(d[16]),y=Number(d[17]);
            float ex=x+Number(d[18])*(factor.x-1)+Number(d[20])*(factor.y-1);
            float ey=y+Number(d[19])*(factor.x-1)+Number(d[21])*(factor.y-1);
            for(int side=0;side<2;side++){
                bool flip=side==1;
                Set(clip,i,flip);
                Check(!live.Draw(sprite,mr,clip,i,0,air,unknown)&&!mr.forceRenderingOff,"Unknown crest collision "+key);
                if(target!=null)target.Enable(side==1);
                Check(live.Draw(sprite,mr,clip,i,0,air,group),"weapon "+key);
                Check(mr.forceRenderingOff&&live.LiveLayer.enabled,"source visible "+key);
                var a=Read();
                if(!flip)Snapshot(key+"-key");
                if(string.IsNullOrEmpty(sprite.CurrentSprite.name)){
                    Check(name=="Revenge Slash"&&Area(a)>9000,"anonymous sprite "+key);anonymous++;
                }
                Check(live.Draw(sprite,mr,clip,i,.5f,air,group),"inbetween "+key);
                var mid=Read();
                if(!flip)Snapshot(key+"-mid");
                if(target!=null){
                    if(charge){
                        var part=target.b&&flip?target.b:target.a;
                        part.transform.localScale=new Vector3(factor.x,1,1);
                        charging++;
                    }else target.owner.transform.localScale=Vector3.Scale(target.initial,new Vector3(factor.x,factor.y,1));
                }
                Check(live.Draw(sprite,mr,clip,i,0,air,group),"scaled "+key);
                var b=Read();
                if(!flip&&target!=null)Snapshot(key+"-long");
                var stats=Stats(a,b,mid).Split('\t');
                if(stats[3]!="0"||stats[0]!=stats[1])extended++;
                if(target!=null){
                    if(charge){
                        target.a.transform.localScale=Vector3.one;
                        if(target.b)target.b.transform.localScale=Vector3.one;
                    }else target.owner.transform.localScale=target.initial;
                    Check(live.Draw(sprite,mr,clip,i,0,air,group),"release "+key);
                    Check(Stats(a,a,Read()).Split('\t')[4]=="0","stale reach "+key);
                    target.Reset();grips++;
                }
                Check(Edge(a)+Edge(b)+Edge(mid)==0,"weapon clipped "+key);
                output.WriteLine(string.Join("\t",new[]{key,side.ToString(),stats[0],stats[1],stats[5],
                    (target==null?0:Gap(a,x,y,flip)).ToString(),(target==null?0:Gap(b,ex,ey,flip)).ToString(),
                    stats[3],stats[4],Round(x),Round(y),Round(ex),Round(ey)}));
                total++;
            }
            if(total%28==0)yield return null;
          }
        }
        Note("Weapons "+total+" tips "+grips+" scaled "+extended+" anonymous "+anonymous+" charges "+charging);
        Check(anonymous==20&&total==rows.Length*2&&charging>50,"weapon coverage");
        foreach(var d in rows.Where(a=>a[2]=="0"&&a[3]=="main")){
            var c=Clip(library[d[7]],d[1]);
            var group=roots[Equipped(d[0])];
            var target=d[4]=="0"?null:targets[d[0]+"/"+d[4]];
            if(target!=null)target.Enable(false);
            anim.Stop();anim.Library=library[d[7]];anim.PlayFrom(c,0);
            int n=Mathf.CeilToInt(60f*c.frames.Length/c.fps);
            if(c.wrapMode!=tk2dSpriteAnimationClip.WrapMode.Once)n*=2;
            for(int j=0;j<n;j++){
                if(j>0)anim.UpdateAnimation(1f/60f);
                Check(live.Follow(sprite,mr,anim,false,group),"weapon clock "+d[1]+" "+j);
                clock++;
            }
            if(target!=null)target.Reset();
        }
        // Compare every cell, including shared anticipation and release.
        // Witch DownSpike has identical wrists before its two contact cells.
        int switches=0,unchanged=0;
        foreach(var d in rows.Where(a=>int.Parse(a[0])>=9)){
            string primary=Equipped(d[0]).ToString();
            var standard=rows.Single(a=>a[0]==primary&&a[1]==d[1]&&a[2]==d[2]&&a[3]==d[3]);
            var c=Clip(library[d[7]],d[1]);
            var g=roots[Equipped(d[0])];var other=targets[d[0]+"/"+d[4]];
            var common=targets[primary+"/"+standard[4]];
            int cell=int.Parse(d[2]);bool air=d[3]=="air";
            float x=Number(standard[16]),y=Number(standard[17]),u=Number(d[16]),v=Number(d[17]);
            bool distinct=Mathf.Abs(x-u)+Mathf.Abs(y-v)>.01f;
            for(int side=0;side<2;side++){
                bool flip=side==1;
                string label=string.Join("-",d.Take(4).ToArray())+"/"+side;
                Set(c,cell,flip);
                common.Enable(false);
                Check(live.Draw(sprite,mr,c,cell,0,air,g),"primary "+label);
                var basic=Read();
                common.Reset();other.Enable(false);
                Check(live.Draw(sprite,mr,c,cell,0,air,g),"other mode "+label);
                var alt=Read();
                other.Reset();common.Enable(false);
                Check(live.Draw(sprite,mr,c,cell,0,air,g),"primary again "+label);
                var back=Read();
                Check(Gap(basic,x,y,flip)<=9&&Gap(alt,u,v,flip)<=9,"mode tip "+label);
                Check((Stats(basic,basic,alt).Split('\t')[4]!="0")==distinct,"mode pose "+label);
                Check(Stats(basic,basic,back).Split('\t')[4]=="0","mode return "+label);
                common.Reset();
                if(distinct)switches++;else unchanged++;
            }
        }
        Check(switches>0&&unchanged>0,"mode change coverage");
        Note("Mode comparison "+switches+" changed "+unchanged+" shared");
        Note("Weapon clocks "+clock+" mode switches OK");
        anim.Stop();anim.Library=knight;
        live.Draw(sprite,mr,null,-1,0);
        foreach(var g in roots.Values)Destroy(g.ActiveRoot);
        Destroy(unknown.ActiveRoot);
    }
}
