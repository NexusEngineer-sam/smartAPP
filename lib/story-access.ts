import { prisma } from "@/lib/db";

export async function canViewCampusStory(storyId:string,userId:string):Promise<boolean>{
  const rows=await prisma.$queryRaw<Array<{allowed:boolean}>>`
    SELECT (
      s."userId"=${userId}
      OR s."privacy"='ALL'
      OR (s."privacy"='CONTACTS' AND EXISTS (
        SELECT 1 FROM "ChatConversation" c
        JOIN "ChatParticipant" mine ON mine."conversationId"=c."id" AND mine."userId"=${userId}
        JOIN "ChatParticipant" owner ON owner."conversationId"=c."id" AND owner."userId"=s."userId"
        WHERE c."isGroup"=false AND c."requestStatus"='ACCEPTED'
      ))
      OR (s."privacy"='EXCEPT' AND EXISTS (
        SELECT 1 FROM "ChatConversation" c
        JOIN "ChatParticipant" mine ON mine."conversationId"=c."id" AND mine."userId"=${userId}
        JOIN "ChatParticipant" owner ON owner."conversationId"=c."id" AND owner."userId"=s."userId"
        WHERE c."isGroup"=false AND c."requestStatus"='ACCEPTED'
      ) AND NOT (s."excludedIds" ? ${userId}))
      OR (s."privacy"='ONLY' AND s."includedIds" ? ${userId})
    ) AS allowed
    FROM "CampusStory" s WHERE s."id"=${storyId} AND s."expiresAt">NOW() LIMIT 1
  `;
  return rows[0]?.allowed===true;
}
