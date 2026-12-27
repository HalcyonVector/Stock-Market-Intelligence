"use client";
/* Extra Safe Invest calculators. All maths runs in the browser (no API calls
 * beyond the instrument list), and saved goals live in this browser's
 * localStorage, so none of this costs any free-tier quota. */
export { fmtMoney } from "./ToolFields";
export { RealReturnsTab } from "./RealReturnsTab";
export { LadderTab } from "./LadderTab";
export { SipVsLumpSum } from "./SipVsLumpSum";
export { requiredMonthly } from "./saved-goals";
export { SavedGoals } from "./SavedGoals";
export { RatesNotice } from "./RatesNotice";
