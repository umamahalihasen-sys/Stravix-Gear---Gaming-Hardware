import { eq } from "drizzle-orm";
import { db } from "@/db";
import { pcBuilds, pcBuildItems } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { getBuilderComponents } from "@/lib/catalog";
import { COMPONENT_TYPES } from "@/lib/compat";
import { Breadcrumbs, PageTitle } from "@/components/common";
import { PcBuilder, type BuilderInitial } from "@/components/pc-builder";

export const metadata = {
  title: "Gaming PC Builder",
  description: "Build a custom PC with real-time compatibility checking.",
};

export default async function PcBuilderPage({ searchParams }: { searchParams: Promise<{ build?: string }> }) {
  const sp = await searchParams;
  const s = await getSession();
  let initial: BuilderInitial | undefined;
  if (sp.build) {
    const isUuid = /^[0-9a-f-]{36}$/i.test(sp.build);
    const [b] = isUuid
      ? await db.select().from(pcBuilds).where(eq(pcBuilds.id, sp.build))
      : await db.select().from(pcBuilds).where(eq(pcBuilds.shareCode, sp.build));
    const isOwner = !!b && !!s && b.userId === s.id;
    const isShared = !!b && !isUuid && b.shareCode === sp.build;
    if (b && (isOwner || isShared)) {
      const its = await db.select().from(pcBuildItems).where(eq(pcBuildItems.pcBuildId, b.id));
      const comps = await Promise.all(COMPONENT_TYPES.map(async (t) => [t.key, await getBuilderComponents(t.key)] as const));
      const items: BuilderInitial["items"] = its.flatMap((i) => {
        const c = comps.find(([k]) => k === i.componentType)?.[1].find((x) => x.id === i.productId);
        return c
          ? [
              {
                type: i.componentType,
                quantity: i.quantity,
                comp: {
                  id: c.id,
                  name: c.name,
                  slug: c.slug,
                  sku: c.sku,
                  brand: c.brand,
                  price: c.price,
                  stock: c.stock,
                  image: c.image,
                  verification_status: c.verification_status,
                  specs: c.specs,
                },
              },
            ]
          : [];
      });
      initial = {
        id: isOwner ? b.id : undefined,
        name: b.buildName,
        shareCode: b.shareCode ?? undefined,
        items,
      };
    }
  }
  return (
    <div className="container-x pb-14">
      <Breadcrumbs items={[["PC Builder"]]} />
      <PageTitle
        title="Gaming PC Builder"
        sub="Choose your parts. Compatibility checks run only for products whose specifications have been verified against manufacturer data."
      />
      <PcBuilder key={sp.build ?? "new"} signedIn={!!s} initial={initial} />
    </div>
  );
}
