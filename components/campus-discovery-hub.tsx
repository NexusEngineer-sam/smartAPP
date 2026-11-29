"use client";

import SocialFeed from "@/components/social-feed";

type User = { id:string; name:string; email:string; role:string; avatarUrl?:string|null };
type Notice = { id:string; title:string; body:string; createdAt:string };

export default function CampusDiscoveryHub({user}:{user:User;notices:Notice[]}) {
  return <section className="discovery-hub discovery-facebook-layout">
    <SocialFeed user={user} showStories={false}/>
  </section>;
}
