using System;
using System.IO;
using System.Linq;
using System.Reflection;
using UnityEngine;
using UnityEngine.UI;

public sealed partial class LapplandQA600 {
    void VerifyBadge(){
        // Same toggle entry as Keyboard.f8Key. Do not send keyboard events.
        live.Draw(sprite,mr,null,-1,0);
        if(mr)mr.enabled=false;
        Check(live.Dynamics,"default accents");
        int captures=0;
        for(int j=0;j<2;j++){
            live.ToggleDynamics();
            bool state=j!=0;
            Check(live.Ready&&live.Dynamics==state,"toggle state");
            var flags=BindingFlags.NonPublic|BindingFlags.Instance;
            var info=live.GetType().GetField("badge",flags).GetValue(live);
            Check(info!=null,"HUD object missing");
            var canvas=Resources.FindObjectsOfTypeAll<Canvas>().Single(b=>b&&b.gameObject.name=="Lappland Motion Status");
            Check(canvas.isActiveAndEnabled&&!canvas.GetComponent<GraphicRaycaster>(),"HUD not active or has a raycaster");
            Check(canvas.GetComponentsInChildren<Graphic>(true).All(g=>!g.raycastTarget),"badge intercepts inputs");
            var all=canvas.GetComponentsInChildren<Text>(true);
            var text=all.Single(item=>item.name=="Now");
            var prior=all.Single(item=>item.name=="Before");
            var caption=all.Single(item=>item.name=="Motion");
            bool chinese=caption.text=="动作增强";
            string on=chinese?"开":"ON",off=chinese?"关":"OFF";
            Check(text.text==(state?on:off)&&prior.enabled&&prior.text.Contains(state?off:on),"wrong switching order");
            Check(canvas.renderMode==RenderMode.ScreenSpaceOverlay&&canvas.sortingOrder>0,"HUD order");
            Canvas.ForceUpdateCanvases();
            Check(all.All(t=>t.font!=null&&t.cachedTextGenerator.characterCountVisible>0),"missing status text");
            // Render the actual hierarchy at full scale into the private
            // camera. Never touch any other canvas or the gameplay camera.
            var r=(RectTransform)canvas.transform;
            var original=r.localScale;
            var origPos=r.position;
            var layers=canvas.GetComponentsInChildren<Transform>(true);
            var oldLayers=layers.Select(x=>x.gameObject.layer).ToArray();
            try{
                foreach(var child in layers)child.gameObject.layer=28;
                canvas.renderMode=RenderMode.WorldSpace;
                canvas.worldCamera=cam;r.sizeDelta=new Vector2(W,H);
                r.position=cam.transform.position+Vector3.forward*10f;r.localScale=Vector3.one/64f;
                Canvas.ForceUpdateCanvases();
                var changed=Read();Snapshot(state?"status-on":"status-off");
                int wide=Area(changed);Check(wide>=7000&&wide<20000,"HUD extent "+wide);
                var t=info.GetType();
                t.GetField("until",flags).SetValue(info,Time.unscaledTime-5f);
                var tick=t.GetMethod("Tick",BindingFlags.Instance|BindingFlags.Public);
                tick.Invoke(info,new object[]{state,true});
                Canvas.ForceUpdateCanvases();
                var compact=Read();Snapshot(state?"status-small-on":"status-small-off");
                int small=Area(compact);
                Check(!prior.enabled&&!caption.enabled&&text.enabled&&text.text==(state?on:off),"compact mode");
                Check(small>=2100&&small<4800,"compact bounds "+small);
                tick.Invoke(info,new object[]{state,false});
                Check(!canvas.gameObject.activeSelf,"status left on hidden HUD");
                Note("Badge "+caption.text+" "+prior.text+" "+text.text+" font "+text.font.name+" pixels "+wide+"/"+small);
                captures+=2;
            }finally{
                r.localScale=original;r.position=origPos;
                canvas.worldCamera=null;canvas.renderMode=RenderMode.ScreenSpaceOverlay;
                for(int k=0;k<layers.Length;k++)layers[k].gameObject.layer=oldLayers[k];
            }
        }
        if(mr)mr.enabled=true;
        Check(live.Dynamics&&captures==4,"badge state");
        Note("Badge activation, labels, compact mode and HUD hide OK");
    }
}
