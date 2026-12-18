// A non-interactive HUD. Uses unscaled time so switching in pause, or
// pressing F8 twice quickly, still shows the latest state immediately.
using System;
using UnityEngine;
using UnityEngine.UI;
using Object=UnityEngine.Object;

namespace Lappland.Live {
    internal sealed class MotionBadge : IDisposable {
        static readonly Color Ink=new Color32(14,17,25,238);
        static readonly Color White=new Color32(246,247,251,255);
        static readonly Color Soft=new Color32(190,197,213,255);
        static readonly Color Mint=new Color32(141,240,208,255);
        static readonly Color Gold=new Color32(255,200,131,255);
        static readonly Vector2 TopRight=new Vector2(1,1);
        static readonly Vector2 Centre=new Vector2(.5f,.5f);
        GameObject root;
        Canvas canvas;
        CanvasGroup opacity;
        RectTransform frame;
        Image rim,key,plate;
        Text keyLabel,title,prior,label;
        Font font;
        bool dynamicFont,zh,hasShown,open,lastState,lastFlip,manual;
        float began,until;
        Sprite panel;
        Texture2D square;
        public bool Alive {get{return root&&canvas&&font;}}
        static RectTransform Make(string name,Transform parent){
            var r=(RectTransform)new GameObject(name,typeof(RectTransform)).transform;
            r.gameObject.hideFlags=HideFlags.HideAndDontSave;
            if(parent)r.SetParent(parent,false);
            r.anchorMin=r.anchorMax=r.pivot=Centre;
            return r;
        }
        static void Place(RectTransform r,float x,float width,float height){
            r.anchorMin=r.anchorMax=r.pivot=new Vector2(0,.5f);
            r.sizeDelta=new Vector2(width,height);r.anchoredPosition=new Vector2(x,0);
        }
        Image Block(string name,Transform parent,Color color){
            var go=Make(name,parent).gameObject;
            var im=go.AddComponent<Image>();im.raycastTarget=false;
            im.sprite=panel;im.type=Image.Type.Sliced;im.color=color;
            return im;
        }
        Text Caption(string name,int size,Color color,FontStyle style){
            var t=Make(name,frame).gameObject.AddComponent<Text>();
            t.raycastTarget=false;t.supportRichText=false;
            t.font=font;t.fontSize=size;t.fontStyle=style;t.alignment=TextAnchor.MiddleCenter;
            t.horizontalOverflow=HorizontalWrapMode.Overflow;t.verticalOverflow=VerticalWrapMode.Overflow;
            t.color=color;
            return t;
        }
        void MakePanel(){
            // Small nine-slice with a soft, eight-pixel corner.
            square=new Texture2D(24,24,TextureFormat.RGBA32,false);
            square.hideFlags=HideFlags.HideAndDontSave;square.name="Lappland HUD corner";
            square.wrapMode=TextureWrapMode.Clamp;square.filterMode=FilterMode.Bilinear;
            for(int y=0;y<24;y++)for(int x=0;x<24;x++){
                float a=Mathf.Max(0f,Mathf.Abs(x-11.5f)-4f),b=Mathf.Max(0f,Mathf.Abs(y-11.5f)-4f);
                square.SetPixel(x,y,new Color(1,1,1,Mathf.Clamp01(8.3f-Mathf.Sqrt(a*a+b*b))));
            }
            square.Apply(false,true);
            panel=Sprite.Create(square,new Rect(0,0,24,24),Centre,100,0,SpriteMeshType.FullRect,new Vector4(9,9,9,9));
            panel.hideFlags=HideFlags.HideAndDontSave;
        }
        internal void Create(){
            var holder=Make("Lappland Motion Status",null);root=holder.gameObject;
            root.SetActive(false);Object.DontDestroyOnLoad(root);
            canvas=root.AddComponent<Canvas>();canvas.renderMode=RenderMode.ScreenSpaceOverlay;
            canvas.sortingOrder=30120;canvas.pixelPerfect=true;
            opacity=root.AddComponent<CanvasGroup>();opacity.blocksRaycasts=false;opacity.interactable=false;
            MakePanel();
            try{
                font=Font.CreateDynamicFontFromOSFont(new[]{"Microsoft YaHei UI","Microsoft YaHei","SimHei","Noto Sans CJK SC","PingFang SC","Arial"},24);
                dynamicFont=font!=null;
            }catch(Exception){font=null;}
            if(!font)font=Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
            zh=font.HasCharacter('开')&&font.HasCharacter('关')&&font.HasCharacter('增')&&font.HasCharacter('强');
            rim=Block("Outline",holder,Mint);frame=rim.rectTransform;
            frame.anchorMax=frame.anchorMin=frame.pivot=TopRight;
            frame.anchoredPosition=new Vector2(-30,-26);
            var background=Block("Ink",frame,Ink).rectTransform;
            background.anchorMin=Vector2.zero;background.anchorMax=Vector2.one;
            background.offsetMin=new Vector2(1,1);background.offsetMax=new Vector2(-1,-1);
            key=Block("Keycap",frame,new Color32(52,59,74,255));
            plate=Block("State",frame,Mint);
            keyLabel=Caption("Shortcut",18,White,FontStyle.Bold);keyLabel.text="F8";
            title=Caption("Motion",20,White,FontStyle.Normal);
            title.text=zh?"动作增强":"Motion";
            prior=Caption("Before",17,Soft,FontStyle.Normal);
            label=Caption("Now",19,Ink,FontStyle.Bold);
            Resize();
        }
        void Resize(){
            float factor=Mathf.Clamp(Mathf.Min(Screen.width/1920f,Screen.height/1080f),.76f,2.6f);
            if(Mathf.Abs(canvas.scaleFactor-factor)>.001f)canvas.scaleFactor=factor;
        }
        string State(bool active){return zh?(active?"开":"关"):(active?"ON":"OFF");}
        void Arrange(bool active,bool wide,bool flip){
            if(open==wide&&lastState==active&&lastFlip==flip&&hasShown)return;
            open=wide;lastState=active;lastFlip=flip;hasShown=true;
            var c=active?Mint:Gold;
            rim.color=new Color(c.r,c.g,c.b,wide?.63f:.43f);
            plate.color=c;
            float w=wide?(flip?272f:232f):104f,h=wide?52f:36f;
            frame.sizeDelta=new Vector2(w,h);
            key.enabled=wide;keyLabel.color=wide?White:Soft;
            Place(key.rectTransform,10,43,30);
            Place(keyLabel.rectTransform,wide?10f:4f,43,h);
            title.enabled=wide;Place(title.rectTransform,58,96,h);
            prior.enabled=flip&&wide;
            if(prior.enabled)prior.text=State(!active)+(font.HasCharacter('→')?" →":" >");
            Place(prior.rectTransform,151,53,h);
            Place(plate.rectTransform,w-(wide?64f:56f),wide?54f:49f,wide?32:24);
            Place(label.rectTransform,w-(wide?64f:56f),wide?54f:49f,h);
            label.text=State(active);
            if(zh){
                label.rectTransform.anchoredPosition+=Vector2.up*2f;
                title.rectTransform.anchoredPosition+=Vector2.up*2f;
                prior.rectTransform.anchoredPosition+=Vector2.up*2f;
            }
        }
        public void Notify(bool active,bool changed){
            float now=Time.unscaledTime;
            began=now;until=now+(changed?2.55f:2.0f);manual=changed;
            Arrange(active,true,changed);Resize();
            opacity.alpha=1f;frame.anchoredPosition=new Vector2(-30,-26);
            if(!root.activeSelf)root.SetActive(true);
        }
        public void Tick(bool active,bool visible){
            float now=Time.unscaledTime;bool wide=now<until;
            if(!visible&&!(manual&&wide)){
                if(root.activeSelf)root.SetActive(false);
                return;
            }
            if(!hasShown){Notify(active,false);return;}
            if(!root.activeSelf)root.SetActive(true);
            Resize();
            Arrange(active,wide,manual&&wide);
            float alpha=wide?1f:Mathf.Lerp(.98f,.78f,Mathf.Clamp01((now-until)*4f));
            if(Mathf.Abs(alpha-opacity.alpha)>.001f)opacity.alpha=alpha;
            float offset=wide?6f*Mathf.Pow(1f-Mathf.Clamp01((now-began)*8f),2f):0f;
            if(Mathf.Abs(frame.anchoredPosition.x+30f-offset)>.001f)
                frame.anchoredPosition=new Vector2(-30f+offset,-26f);
        }
        public void Dispose(){
            if(root){root.SetActive(false);Object.Destroy(root);}
            if(panel)Object.Destroy(panel);
            if(square)Object.Destroy(square);
            if(dynamicFont&&font)Object.Destroy(font);
            root=null;
        }
    }
}
