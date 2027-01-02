"use client";
import {useEffect} from "react";

export function ArchiveReturn(){
  useEffect(()=>{
    if(!document.referrer)return;
    const from=new URL(document.referrer);
    if(from.origin!==location.origin||from.pathname!=="/")return;
    const slug=location.pathname.split("/").pop();
    document.querySelectorAll<HTMLAnchorElement>('.journal-back[href="/"]').forEach(link=>{
      link.href="/"+from.search+"#card-"+slug;
    });
  },[]);
  return null;
}
