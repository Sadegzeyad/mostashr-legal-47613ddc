import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import {
  fetchVideos,
  fetchPosts,
  fetchMediaAuthors,
  addMediaAuthor,
  removeMediaAuthor,
  togglePostLike,
  isPostLikedLocally,
  getYouTubeEmbedUrl,
  DEFAULT_MEDIA_AUTHORS,
  SEED_VIDEOS,
  SEED_POSTS,
} from "@/lib/media-center";
import { MediaCenterView } from "@/components/media/MediaCenterView";
import { ReelsPlayer } from "@/components/media/ReelsPlayer";
import { AdminMediaCenter } from "@/components/admin/admin-media-center";


vi.mock("@/integrations/supabase/client", () => {
  const result = { data: null, error: { message: "offline test" } };
  const fn = function () {} as unknown as Record<string, unknown>;
  const chain: unknown = new Proxy(fn, {
    get: (_t, prop) => (prop === "then" ? (r: (v: unknown) => void) => r(result) : chain),
    apply: () => chain,
  });
  return { supabase: chain };
});

describe("المركز الإعلامي والمنشورات ومشغل الشورتات (Media Center System)", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  describe("1. طبقة البيانات ودوال التحويل (Data Layer)", () => {
    it("تقوم بجلب الفيديوهات والمنشورات الافتراضية عند عدم وجود سجلات", async () => {
      const videos = await fetchVideos();
      const posts = await fetchPosts();

      expect(videos.length).toBeGreaterThan(0);
      expect(posts.length).toBeGreaterThan(0);
      expect(videos[0]?.title).toBeTruthy();
      expect(posts[0]?.content).toBeTruthy();
    });

    it("تدير قائمة الكتّاب (جلب وإضافة وحذف) مع الحفظ المحلي", async () => {
      const initial = await fetchMediaAuthors();
      expect(initial.length).toBeGreaterThanOrEqual(DEFAULT_MEDIA_AUTHORS.length);

      const newAuthor = "المحامي / طارق اليماني";
      const afterAdd = await addMediaAuthor(newAuthor);
      expect(afterAdd).toContain(newAuthor);

      const afterRemove = await removeMediaAuthor(newAuthor);
      expect(afterRemove).not.toContain(newAuthor);
    });

    it("تحول روابط يوتيوب والشورتات إلى صيغة Embed صالحة", () => {
      const shortsUrl = "https://www.youtube.com/shorts/5vJ4pTqF5lA";
      const embedUrl = getYouTubeEmbedUrl(shortsUrl);
      expect(embedUrl).toContain("https://www.youtube-nocookie.com/embed/5vJ4pTqF5lA");

      const watchUrl = "https://www.youtube.com/watch?v=abcd1234efg";
      const watchEmbed = getYouTubeEmbedUrl(watchUrl);
      expect(watchEmbed).toContain("abcd1234efg");
    });

    it("تنفذ التبديل التفاؤلي للإعجاب وتحفظ المعرف في التخزين المحلي", async () => {
      const testPostId = "test-post-99";
      expect(isPostLikedLocally(testPostId)).toBe(false);

      const res1 = await togglePostLike(testPostId, 10);
      expect(res1.isLiked).toBe(true);
      expect(res1.newLikes).toBe(11);
      expect(isPostLikedLocally(testPostId)).toBe(true);

      const res2 = await togglePostLike(testPostId, 11);
      expect(res2.isLiked).toBe(false);
      expect(res2.newLikes).toBe(10);
      expect(isPostLikedLocally(testPostId)).toBe(false);
    });
  });

  describe("2. واجهة المركز الإعلامي (MediaCenterView)", () => {
    it("تعرض تبويبي الفيديوهات والمنشورات وتبدل بينهما بنجاح", async () => {
      render(<MediaCenterView />);

      await waitFor(() => {
        expect(screen.getByText("المركز الإعلامي القانوني")).toBeInTheDocument();
      });

      const postsTabButton = screen.getByRole("button", { name: /المنشورات القانونية/ });
      fireEvent.click(postsTabButton);

      await waitFor(() => {
        expect(screen.getByText(SEED_POSTS[0]!.title)).toBeInTheDocument();
      });

      const videosTabButton = screen.getByRole("button", { name: /الفيديوهات/ });
      fireEvent.click(videosTabButton);

      await waitFor(() => {
        expect(screen.getByTestId("videos-thumbnail-list")).toBeInTheDocument();
      });
    });

    it("يعرض الفيديوهات قبل الفتح كقائمة بطاقات مصغرة وبجانبها العنوان وعند النقر يفتح مشغل ريلز ملء الشاشة", async () => {
      render(<MediaCenterView />);

      const list = await screen.findByTestId("videos-thumbnail-list");
      expect(list).toBeInTheDocument();
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

      // وجود الصورة المصغرة والعنوان بجانبها قبل الفتح
      expect(screen.getByAltText(SEED_VIDEOS[0]!.title)).toBeInTheDocument();
      expect(screen.getByText(SEED_VIDEOS[0]!.title)).toBeInTheDocument();

      // النقر على بطاقة الفيديو المصغرة يفتح مشغل الريلز ملء الشاشة
      fireEvent.click(screen.getByText(SEED_VIDEOS[0]!.title));

      expect(await screen.findByRole("dialog")).toBeInTheDocument();
      expect(screen.getByTestId("reels-feed")).toBeInTheDocument();
      expect(screen.getByRole("region", { name: SEED_VIDEOS[0]!.title })).toHaveAttribute(
        "data-active",
        "true",
      );
      expect(screen.getByTestId("video-order-indicator")).toHaveTextContent(
        `1 / ${SEED_VIDEOS.length}`,
      );
    });

    it("يدعم السحب العمودي المستمر وأزرار التالي والسابق ولوحة المفاتيح داخل مشغل الريلز عند الفتح", async () => {
      render(<MediaCenterView />);

      await screen.findByTestId("videos-thumbnail-list");
      fireEvent.click(screen.getByText(SEED_VIDEOS[0]!.title));

      const feed = await screen.findByTestId("reels-feed");
      expect(screen.getByTestId("video-order-indicator")).toHaveTextContent(
        `1 / ${SEED_VIDEOS.length}`,
      );

      // السحب للأعلى داخل مشغل الريلز للانتقال للفيديو الثاني
      fireEvent.touchStart(feed, { touches: [{ clientX: 180, clientY: 320 }] });
      fireEvent.touchEnd(feed, { changedTouches: [{ clientX: 180, clientY: 180 }] });

      await waitFor(() => {
        expect(screen.getByRole("region", { name: SEED_VIDEOS[1]!.title })).toHaveAttribute(
          "data-active",
          "true",
        );
      });
      expect(screen.getByTestId("video-order-indicator")).toHaveTextContent(
        `2 / ${SEED_VIDEOS.length}`,
      );

      // السحب للأسفل للعودة للفيديو الأول
      fireEvent.touchStart(feed, { touches: [{ clientX: 180, clientY: 150 }] });
      fireEvent.touchEnd(feed, { changedTouches: [{ clientX: 180, clientY: 290 }] });

      await waitFor(() => {
        expect(screen.getByRole("region", { name: SEED_VIDEOS[0]!.title })).toHaveAttribute(
          "data-active",
          "true",
        );
      });

      // النقر على زر "الفيديو السابق" يلتف دائرياً لآخر فيديو
      const prevButtons = screen.getAllByRole("button", { name: "الفيديو السابق" });
      fireEvent.click(prevButtons[0]!);

      const lastVideo = SEED_VIDEOS[SEED_VIDEOS.length - 1]!;
      await waitFor(() => {
        expect(screen.getByRole("region", { name: lastVideo.title })).toHaveAttribute(
          "data-active",
          "true",
        );
      });
      expect(screen.getByTestId("video-order-indicator")).toHaveTextContent(
        `${SEED_VIDEOS.length} / ${SEED_VIDEOS.length}`,
      );

      // الضغط على ArrowDown يلتف دائرياً إلى الفيديو الأول
      fireEvent.keyDown(feed, { key: "ArrowDown" });

      await waitFor(() => {
        expect(screen.getByRole("region", { name: SEED_VIDEOS[0]!.title })).toHaveAttribute(
          "data-active",
          "true",
        );
      });

      // إغلاق المشغل يعود للقائمة المصغرة
      fireEvent.click(screen.getByRole("button", { name: "إغلاق المشغل" }));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(screen.getByTestId("videos-thumbnail-list")).toBeInTheDocument();
    });

    it("تتيح زر اقرأ المزيد لتوسيع صندوق المحتوى في المنشورات", async () => {
      render(<MediaCenterView initialTab="posts" />);

      await waitFor(() => {
        expect(screen.getByText(SEED_POSTS[0]!.title)).toBeInTheDocument();
      });

      const readMoreButtons = screen.getAllByRole("button", { name: /اقرأ المزيد/ });
      expect(readMoreButtons.length).toBeGreaterThan(0);

      fireEvent.click(readMoreButtons[0]!);

      expect(screen.getByText("عرض أقل")).toBeInTheDocument();
    });
  });

  describe("3. مشغل الشورتات العمودي (ReelsPlayer)", () => {
    it("يعرض المشغل بكامل الشاشة مع العنوان وأزرار التفاعل والإغلاق", () => {
      const handleClose = vi.fn();
      render(<ReelsPlayer video={SEED_VIDEOS[0]!} onClose={handleClose} />);

      expect(screen.getByText(SEED_VIDEOS[0]!.title)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /أعجبني/ })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /مشاركة الفيديو/ })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /إغلاق المشغل/ })).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: /إغلاق المشغل/ }));
      expect(handleClose).toHaveBeenCalled();
    });
  });

  describe("4. شاشة إدارة المركز الإعلامي (AdminMediaCenter)", () => {
    it("تعرض جدول الفيديوهات والمنشورات وزر الإضافة", async () => {
      render(<AdminMediaCenter />);

      await waitFor(() => {
        expect(
          screen.getByText("إدارة المركز الإعلامي (الفيديوهات والمنشورات)"),
        ).toBeInTheDocument();
      });

      expect(screen.getByRole("button", { name: /إضافة فيديو جديد/ })).toBeInTheDocument();
      expect(screen.getByText("الفيديوهات والشورتات")).toBeInTheDocument();
      expect(screen.getByText("المنشورات والمقالات")).toBeInTheDocument();
    });

    it("تتيح في إدارة المنشورات فتح النموذج في نفس الصفحة واختيار الكاتب من قائمة سيلكت وإضافة كاتب جديد", async () => {
      render(<AdminMediaCenter />);

      await waitFor(() => {
        expect(screen.getByText("المنشورات والمقالات")).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole("button", { name: /المنشورات والمقالات/ }));
      fireEvent.click(screen.getByRole("button", { name: /إضافة منشور قانوني/ }));

      const formRegion = screen.getByRole("region", { name: /إضافة منشور قانوني جديد/ });
      expect(formRegion).toBeInTheDocument();
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

      const authorSelect = screen.getByLabelText("اختر الكاتب") as HTMLSelectElement;
      expect(authorSelect.tagName).toBe("SELECT");
      expect(authorSelect.options.length).toBeGreaterThanOrEqual(DEFAULT_MEDIA_AUTHORS.length);

      const newAuthorInput = screen.getByLabelText("إضافة كاتب جديد");
      fireEvent.change(newAuthorInput, { target: { value: "المستشار / خالد الحمادي" } });
      fireEvent.click(screen.getByRole("button", { name: /إضافة كاتب/ }));

      await waitFor(() => {
        expect(authorSelect.value).toBe("المستشار / خالد الحمادي");
      });
    });
  });
});
