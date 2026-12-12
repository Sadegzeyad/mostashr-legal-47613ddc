import { CourtsInteractiveMap } from "@/components/courts-map";

export interface CourtsGuideViewProps {
  initialType?: string;
  showBackButton?: boolean;
  onBack?: () => void;
}

/**
 * دليل المحاكم في اليمن — الخريطة القضائية التفاعلية الاحترافية (صنعاء الكبرى)
 * تم استبدال الواجهة السابقة بالكامل بالخريطة القضائية المتجهة وبطاقات الاختصاص المكاني والنوعي.
 */
export function CourtsGuideView({ showBackButton = false, onBack }: CourtsGuideViewProps) {
  return <CourtsInteractiveMap showBackButton={showBackButton} onBack={onBack} />;
}

export default CourtsGuideView;
