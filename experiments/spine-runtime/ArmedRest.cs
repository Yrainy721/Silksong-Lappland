// Match only the full-outfit Knight frames for combat rest. The same
// native weak_idle sprites also appear in an explicitly unarmed cutscene,
// so a sprite-name-only alias would put swords in that cutscene as well.
using System;
using System.Collections.Generic;

namespace Lappland.Live {
    internal static class ArmedRest {
        static int Count(string n){
            switch(n){
                case "Idle Hurt":return 8;
                case "Idle Hurt Windy":case "Hurt Look Up":case "Hurt Look Down":return 7;
                case "Hurt Look Up Windy":case "Hurt Look Down Windy":return 6;
                case "Hurt Look Up End":case "Hurt Look Down End":
                case "Hurt Look Up Windy End":case "Hurt Look Down Windy End":return 1;
                case "Hurt To Idle":return 4;
                case "Roar To LookUp":return 14;
                default:return 0;
            }
        }
        public static bool Matches(string name){return Count(name)!=0;}
        public static bool Resolve(Dictionary<string,Slot[]> bank,string name,int count,int index,
                                   string collection,string address,out Slot[] source,out int at){
            source=null;at=0;
            if(count!=Count(name)||count==0||String.IsNullOrEmpty(address))return false;
            if(collection=="Lappland_Pages"){
                int split=address.LastIndexOf('#');
                if(split<1||address.Length!=split+1+name.Length||
                   String.CompareOrdinal(address,split+1,name,0,name.Length)!=0)return false;
            }else if(collection!="Knight")return false;
            bool roar=name=="Roar To LookUp";
            if(roar){
                if(!address.StartsWith("roar_lock",StringComparison.Ordinal)&&
                   !address.StartsWith("soft_land",StringComparison.Ordinal)&&
                   !address.StartsWith("Hornet_look_up",StringComparison.Ordinal))return false;
            }else if(!address.StartsWith("weak_idle",StringComparison.Ordinal)&&
                     !address.StartsWith("hornet_into_weak_idle",StringComparison.Ordinal)&&
                     !(name=="Hurt To Idle"&&address.StartsWith("to_idle",StringComparison.Ordinal)))return false;
            string route="Idle";
            if(roar){
                if(index>=6){route="LookUp";index-=6;}
            }else if(name=="Idle Hurt"||name=="Idle Hurt Windy"){
                if(name=="Idle Hurt Windy")route="Idle Windy";
                index=Math.Max(0,index-2);
            }else if(name!="Hurt To Idle"){
                bool up=name.StartsWith("Hurt Look Up",StringComparison.Ordinal);
                bool windy=name.IndexOf("Windy",StringComparison.Ordinal)>=0;
                route=windy?(up?"LookUp Windy":"LookDown Windy"):(up?"LookUp":"LookDown");
            }
            if(!bank.TryGetValue(route,out source)||source.Length==0)return false;
            at=Math.Min(index,source.Length-1);
            return true;
        }
    }
}
