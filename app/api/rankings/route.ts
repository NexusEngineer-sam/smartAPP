import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET() {
  const current = await getCurrentUser();
  if (!current) return NextResponse.json({ error: "Tafadhali ingia tena." }, { status: 401 });
  try {
    const [posts, videos, registrations, communityMessages] = await Promise.all([
      prisma.globalCommunityPost.groupBy({ by: ["userId"], _count: { _all: true } }),
      prisma.campusVideo.groupBy({ by: ["userId"], where: { status: "PUBLISHED" }, _count: { _all: true } }),
      prisma.eventRegistration.groupBy({ by: ["userId"], _count: { _all: true } }),
      prisma.globalCommunityMessage.groupBy({ by: ["userId"], _count: { _all: true } }),
    ]);
    const score = new Map<string, { posts:number; videos:number; events:number; messages:number; points:number }>();
    function add(rows: Array<{userId:string;_count:{_all:number}}>, key:"posts"|"videos"|"events"|"messages", points:number) {
      for (const row of rows) {
        const value = score.get(row.userId) || { posts:0, videos:0, events:0, messages:0, points:0 };
        value[key] = row._count._all;
        value.points += row._count._all * points;
        score.set(row.userId, value);
      }
    }
    add(posts,"posts",2); add(videos,"videos",3); add(registrations,"events",2); add(communityMessages,"messages",1);
    const ranked = [...score.entries()].filter(([,v])=>v.points>0).sort((a,b)=>b[1].points-a[1].points).slice(0,100);
    const users = await prisma.user.findMany({
      where: { id: { in: ranked.map(([id])=>id) }, isActive: true, role: { not: "ADMIN" } },
      select: { id:true, name:true, avatarUrl:true, university:true, course:true },
    });
    const byId = new Map(users.map(user=>[user.id,user]));
    const items = ranked.flatMap(([id,stats])=>{
      const user=byId.get(id); if(!user)return [];
      return [{user,points:stats.points,contributions:stats}];
    }).slice(0,100).map((item,index)=>({...item,rank:index+1}));
    return NextResponse.json({ items, scoring: { publishedVideo:3, communityPost:2, eventRegistration:2, communityMessage:1 }, updatedAt:new Date().toISOString() });
  } catch (error) {
    console.error("NEXUS_RANKINGS_ERROR",error);
    return NextResponse.json({ error:"Imeshindikana kupakia rankings kwa sasa." },{status:500});
  }
}
