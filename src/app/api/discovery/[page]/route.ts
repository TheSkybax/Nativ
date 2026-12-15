import { NextResponse } from "next/server";
import {
  DISCOVERY_PAGE_SIZE,
  getDiscoveryPage,
  getDiscoveryPageCount
} from "@/lib/discovery-pagination";
import {
  discoveryPool,
  getPublicDiscoveryOptions,
  publicDiscoveryViewer
} from "@/lib/discovery-pool";

// Static export builds one JSON file per ranked page. The client requests the
// next page as the scroll sentinel reaches the bottom of the feed.
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  const totalPages = getDiscoveryPageCount(discoveryPool, publicDiscoveryViewer, {
    ...getPublicDiscoveryOptions(),
    pageSize: DISCOVERY_PAGE_SIZE
  });

  return Array.from({ length: totalPages }, (_, index) => ({
    page: String(index + 1)
  }));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ page: string }> }
) {
  const { page } = await params;
  const payload = getDiscoveryPage(
    discoveryPool,
    publicDiscoveryViewer,
    {
      ...getPublicDiscoveryOptions(),
      pageSize: DISCOVERY_PAGE_SIZE
    },
    page
  );

  return NextResponse.json(payload);
}
