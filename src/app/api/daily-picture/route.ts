export const dynamic = "force-static";

import { NextResponse } from "next/server";
import {
  DAILY_PICTURE_WINDOW_END_HOUR,
  DAILY_PICTURE_WINDOW_START_HOUR,
  yesterdayPictures
} from "@/lib/daily-picture";

export async function GET() {
  return NextResponse.json({
    windowStartHour: DAILY_PICTURE_WINDOW_START_HOUR,
    windowEndHour: DAILY_PICTURE_WINDOW_END_HOUR,
    yesterday: yesterdayPictures
  });
}
