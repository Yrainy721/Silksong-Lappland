// Test only. Each comparison is keyed by library, clip, slot and name,
// sampled on the GPU through a live tk2dSprite, including the HUD library.
using UnityEngine;
using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Linq;

public sealed partial class LapplandQA600 {
    IEnumerator VerifyPages(){
        string files=Path.Combine(results,@"..\pages.tsv");
        if(!File.Exists(files)||(!Registered&&!File.Exists(Path.Combine(Home,@"BepInEx\plugins\LapplandMotionLive\LapplandPages.lpa"))))yield break;
        string[] rows=File.ReadAllLines(files);
        if(!Registered){
            int n=live.PageBindings;
            Check(n>=rows.Length,"Only "+n+" page frames. Expected "+rows.Length);
            for(int round=0;round<2;round++){
                live.SetPageBindings(false);
                Check(live.PageBindings==0,"page bindings did not restore");
                live.SetPageBindings(true);
                Check(live.PageBindings==n,"page reapply "+n+" -> "+live.PageBindings);
            }
            Note("Page restore and reapply "+n+" OK");
        }
        var libs=Resources.FindObjectsOfTypeAll<tk2dSpriteAnimation>().Where(b=>b&&b.clips!=null).ToArray();
        var dict=new Dictionary<string,tk2dSpriteAnimationClip>();
        foreach(var lib in libs)foreach(var c in lib.clips)if(c!=null&&c.frames!=null&&c.frames.Length!=0){
            string k=lib.name+"\t"+c.name;
            if(!dict.ContainsKey(k))dict.Add(k,c);
        }
        var dest=Path.Combine(results,@"..\pages-reference.bin");
        int missed=0,num=0,errors=0,wrong=0;
        double worst=1,largest=0;
        byte[] rgba=new byte[(W/4)*(H/4)*4],refData=new byte[rgba.Length];
        using(var outFile=new StreamWriter(Path.Combine(results,Registered?@"..\control-pages.tsv":@"..\loaded-pages.tsv")))
        using(var file=new FileStream(dest,Registered?FileMode.Create:FileMode.Open,Registered?FileAccess.Write:FileAccess.Read)){
            foreach(string row in rows){
                var a=row.Split('\t');int idx=int.Parse(a[2]);
                tk2dSpriteAnimationClip clip;
                Check(dict.TryGetValue(a[0]+"\t"+a[1],out clip),"missing clip "+row);
                Set(clip,idx,false);
                if(sprite.CurrentSprite.name!=a[3]||(!Registered&&sprite.Collection.spriteCollectionName!="Lappland_Pages")){
                    if(missed++<8)Note("Page missing "+row+" seen "+sprite.CurrentSprite.name+" "+sprite.Collection.name);
                }
                var pic=Read();
                if(a[0]=="HUD Anim"&&a[1]=="Blue Appear"&&a[2]=="3"){
                    var mat=mr.sharedMaterial;
                    Note("HUD "+mat.name+" "+mat.mainTexture.name+" "+mat.shader.name+" "+mat.color+" "+String.Join(" ",mat.shaderKeywords));
                    Snapshot(Registered?"compare-old-hud":"compare-new-hud");
                }
                int pos=0,total=0,overlap=0,error=0,solid=0;
                for(int y=1;y<H;y+=4)for(int x=2;x<W;x+=4){
                    Color32 c=pic[y*W+x];rgba[pos++]=c.r;rgba[pos++]=c.g;rgba[pos++]=c.b;rgba[pos++]=c.a;
                    if(c.a>100)solid++;
                }
                if(Registered)file.Write(rgba,0,rgba.Length);
                else{
                    int used=0;
                    while(used<rgba.Length){
                        int size=file.Read(refData,used,rgba.Length-used);
                        if(size==0)throw new EndOfStreamException(row);
                        used+=size;
                    }
                    for(int j=0;j<rgba.Length;j+=4){
                        bool source=refData[j+3]>100,current=rgba[j+3]>100;
                        if(source||current)total++;
                        if(source&&current){
                            overlap++;
                            error+=Math.Abs(rgba[j]-refData[j])+Math.Abs(rgba[j+1]-refData[j+1])+Math.Abs(rgba[j+2]-refData[j+2]);
                        }
                    }
                }
                double iou=total==0?1:(double)overlap/total;
                double mae=overlap==0?0:(double)error/(3*overlap);
                if(!Registered){
                    worst=Math.Min(worst,iou);largest=Math.Max(largest,mae);
                    if(total-overlap>Math.Max(2,total*.018)){if(errors++<5)Note("Geometry differs "+row+" "+overlap+"/"+total);}
                    if(mae>5){if(wrong++<5)Note("Color differs "+row+" "+mae);}
                }
                outFile.WriteLine(row+"\t"+solid+"\t"+overlap+"\t"+total+"\t"+Round((float)iou)+"\t"+Round((float)mae));
                num++;
                if(num%120==0)yield return null;
            }
            Check(file.Position==file.Length,"page control length");
        }
        Note("Shared atlas "+num+" missing "+missed+" geometry "+errors+" colors "+wrong+" worst "+Round((float)worst)+" mean-channel-max "+Round((float)largest));
        Check(missed==0&&errors==0&&wrong==0,"page regression");
    }
}
