// 品牌名（issue #53）：只改“给人看”的字样。
// 包名 @webpob/*、类名 useWebPobStore、目录名、import 路径一律保持 WebPoB 不动，改了会全线报错。
export const BRAND_ZH = '流放PoB2';
export const BRAND_EN = 'Liufang PoB2';

/** 左上角 logo / 浏览器标题 / 分享卡片共用同一个名字。 */
export function brandName(locale: string): string {
  return locale === 'en' ? BRAND_EN : BRAND_ZH;
}

/** 一句话定位（浏览器标签、启动占位、og 描述用）。 */
export function brandTagline(locale: string): string {
  if (locale === 'en') return 'Path of Exile 2 build checker & planner';
  if (locale === 'zh-TW') return '流放之路2 BD 體檢與配裝';
  return '流放之路2 BD 体检与配装';
}

/** 上游 MIT 版权声明必须保留（issue #53 硬约束）。 */
export function brandAttribution(locale: string): string {
  return locale === 'en' ? 'Based on WebPoB (MIT)' : '基于 WebPoB（MIT）修改';
}
