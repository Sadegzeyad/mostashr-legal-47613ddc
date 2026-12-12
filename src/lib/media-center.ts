import { supabase } from "@/integrations/supabase/client";
import { resolveStorageUrl } from "@/lib/storage-url";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

export interface VideoItem {
  id: string;
  title: string;
  thumbnail_url: string;
  video_url: string;
  views: number;
  created_at: string;
  description?: string;
  duration?: string;
}

export interface PostItem {
  id: string;
  title: string;
  content: string;
  author_name: string;
  author_avatar?: string;
  likes: number;
  created_at: string;
}

// بذور بيانات قانونية يمنية جاهزة لضمان عمل الواجهة فوراً حتى قبل ملء الجداول السحابية
export const SEED_VIDEOS: VideoItem[] = [
  {
    id: "vid-1",
    title: "خطوات فحص بصيرة العقار وتجنب الوقوع في فخ التزوير",
    thumbnail_url:
      "https://images.unsplash.com/photo-1450133064473-71024230f91b?auto=format&fit=crop&w=600&q=80",
    video_url: "https://www.youtube.com/shorts/5vJ4pTqF5lA",
    views: 3420,
    created_at: new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString(),
    description:
      "شرح عملي ومبسط لأهم البنود والأختام التي يجب فحصها في بصيرة شراء العقار في صنعاء والمدن اليمنية.",
    duration: "0:58",
  },
  {
    id: "vid-2",
    title: "حقوق العامل عند الفصل التعسفي وفقاً لقانون العمل اليمني",
    thumbnail_url:
      "https://images.unsplash.com/photo-1521791136064-7986c2920216?auto=format&fit=crop&w=600&q=80",
    video_url: "https://www.youtube.com/shorts/7bX5qTqF5lA",
    views: 2190,
    created_at: new Date(Date.now() - 5 * 24 * 3600 * 1000).toISOString(),
    description:
      "تعرف على مكافأة نهاية الخدمة، بدل الإشعار، وحساب التعويض المستحق للعامل عند إنهاء العقد تعسفياً.",
    duration: "1:15",
  },
  {
    id: "vid-3",
    title: "طرق حماية السند لأمر والشيكات من السقوط بالتقادم",
    thumbnail_url:
      "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=600&q=80",
    video_url: "https://www.youtube.com/shorts/8cZ5qTqF5lB",
    views: 4850,
    created_at: new Date(Date.now() - 9 * 24 * 3600 * 1000).toISOString(),
    description:
      "مواعيد تقديم الشيك للوفاء وأوامر الأداء للسندات الإذنية والكمبيالات وفق قانون التجارة اليمني.",
    duration: "0:45",
  },
  {
    id: "vid-4",
    title: "إجراءات رفع دعوى إخلاء المأجور لعدم دفع الإيجار",
    thumbnail_url:
      "https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=600&q=80",
    video_url: "https://www.youtube.com/shorts/9dY5qTqF5lC",
    views: 1840,
    created_at: new Date(Date.now() - 14 * 24 * 3600 * 1000).toISOString(),
    description:
      "شروط الإعذار الرسمي والمدة المحددة قانوناً قبل قيد الدعوى الاستعجالية أمام المحكمة الابتدائية.",
    duration: "1:02",
  },
];

export const SEED_POSTS: PostItem[] = [
  {
    id: "post-1",
    title: "قواعد إثبات ملكية الأراضي والبصائر وفق قانون الإثبات اليمني",
    content: `تعتبر البصائر والمحررات العرفية القديمة من أهم وسائل إثبات الملكية العقارية في اليمن. ومع ذلك، يضع قانون الإثبات رقم (21) لسنة 1992م وتعديلاته شروطاً دقيقة لصحة الاحتجاج بهذه المحررات، وأهمها:
1. ثبوت توقيع الكاتب والشهود العدول المعاصرين لكتابة البصيرة.
2. عدم وجود تضارب أو تناقض في حدود العقار (القبلة، الشام، العدن، والظهر).
3. اتصال وضع اليد وحيازة العقار بصورة هادئة وعلنية دون منازعة قضائية خلال مدد الحيازة القانونية.
وينصح دائماً بتصديق المحررات وتوثيقها لدى قلم التوثيق بالمحكمة المختصة لحفظ الحقوق وتفادي دعاوى التزوير أو النزاعات العقارية المعقدة.`,
    author_name: "المحامي / عصام عبدالله مرفق",
    author_avatar: "",
    likes: 47,
    created_at: new Date(Date.now() - 1 * 24 * 3600 * 1000).toISOString(),
  },
  {
    id: "post-2",
    title: "حقوق العامل والموظف عند انتهاء عقد العمل محدد المدة",
    content: `ينص قانون العمل اليمني رقم (5) لسنة 1995م على أنه إذا انتهت مدة العقد محدد المدة واستمر الطرفان في تنفيذه دون اتفاق صريح، اعتُبر العقد متجدداً لمدة غير محددة.
ويترتب على ذلك ما يلي:
- لا يجوز لرب العمل إنهاء العقد إلا بموجب إشعار كتابي مسبق مدته 30 يوماً على الأقل.
- استحقاق العامل لمكافأة نهاية الخدمة بواقع أجر شهر عن كل سنة من السنوات الخمس الأولى، وأجر نصف شهر عن السنوات التالية.
- استحقاق مقابل رصيد الإجازات السنوية غير المستنفدة.`,
    author_name: "المستشار القانوني / مروان العريقي",
    author_avatar: "",
    likes: 35,
    created_at: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString(),
  },
  {
    id: "post-3",
    title: "شروط وضوابط إصدار الشيك بدون رصيد في القانون التجاري والجزائي",
    content: `جرّم المشرّع اليمني إصدار شيك بدون رصيد قائم وقابل للسحب وفق أحكام المادة (311) من قانون الجرائم والعقوبات اليمني.
ولا يعتد بالدفع بأن الشيك كان ضماناً إذا توافرت فيه كافة الأركان الشكلية للشيك المنصوص عليها في قانون التجارة. وتتمثل خطوات الحماية للمستفيد في:
1. تقديم الشيك للبنك المسحوب عليه والحصول على إفادة كتابية بعدم وجود رصيد.
2. تحرير محضر إثبات واقعة لدى النيابة العامة المختصة خلال المواعيد المحددة.
3. يجوز للمستفيد الجمع بين المطالبة الجزائية والادعاء بالحق المدني للحصول على قيمة الشيك مع التعويض.`,
    author_name: "المحامية / ذكرى الصنعاني",
    author_avatar: "",
    likes: 62,
    created_at: new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString(),
  },
];

const LIKED_POSTS_KEY = "media_center_liked_posts";
const LOCAL_AUTHORS_KEY = "media_center_authors_cache";
const SETTINGS_AUTHORS_KEY = "media_authors";

const DEFAULT_VIDEO_THUMB =
  "https://images.unsplash.com/photo-1450133064473-71024230f91b?auto=format&fit=crop&w=600&q=80";

export function isSafeMediaUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") || trimmed.startsWith("storage:")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export const DEFAULT_MEDIA_AUTHORS: string[] = [
  "المحامي / عصام عبدالله مرفق",
  "المستشار القانوني / مروان العريقي",
  "المحامية / ذكرى الصنعاني",
];

function mergeUniqueAuthors(...lists: (string[] | undefined)[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const list of lists) {
    if (!list) continue;
    for (const raw of list) {
      const name = typeof raw === "string" ? raw.trim() : "";
      if (name && !seen.has(name)) {
        seen.add(name);
        result.push(name);
      }
    }
  }
  return result;
}

async function persistAuthorsList(authors: string[]): Promise<void> {
  try {
    localStorage.setItem(LOCAL_AUTHORS_KEY, JSON.stringify(authors));
  } catch (e) {
    void e;
  }

  try {
    await db.from("app_settings").upsert(
      {
        key: SETTINGS_AUTHORS_KEY,
        value: authors,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "key" },
    );
  } catch (err) {
    console.warn("Could not persist media authors to app_settings:", err);
  }
}

/**
 * جلب قائمة الكتّاب من app_settings مع الدمج مع المحامين والمنشورات والكاش المحلي
 */
export async function fetchMediaAuthors(): Promise<string[]> {
  let cachedAuthors: string[] = [];
  try {
    const cached = localStorage.getItem(LOCAL_AUTHORS_KEY);
    if (cached) {
      const parsed: unknown = JSON.parse(cached);
      if (Array.isArray(parsed)) {
        cachedAuthors = parsed.filter(
          (x): x is string => typeof x === "string" && x.trim().length > 0,
        );
      }
    }
  } catch (e) {
    void e;
  }

  let dbSettingsAuthors: string[] = [];
  let lawyerNames: string[] = [];
  let postAuthors: string[] = [];

  try {
    const [settingsRes, lawyersRes, postsRes] = await Promise.all([
      db.from("app_settings").select("value").eq("key", SETTINGS_AUTHORS_KEY).maybeSingle(),
      db.from("lawyers").select("name, title").eq("is_active", true).order("order_num"),
      db.from("posts").select("author_name"),
    ]);

    if (!settingsRes.error && settingsRes.data && Array.isArray(settingsRes.data.value)) {
      dbSettingsAuthors = (settingsRes.data.value as unknown[]).filter(
        (x): x is string => typeof x === "string" && x.trim().length > 0,
      );
    }
    if (!lawyersRes.error && Array.isArray(lawyersRes.data)) {
      lawyerNames = (lawyersRes.data as Array<{ title?: string | null; name: string }>)
        .map((l) => (l.title ? `${l.title} / ${l.name}` : l.name))
        .filter((n): n is string => typeof n === "string" && n.trim().length > 0);
    }
    if (!postsRes.error && Array.isArray(postsRes.data)) {
      postAuthors = (postsRes.data as Array<{ author_name?: string | null }>)
        .map((p) => p.author_name || "")
        .filter((n): n is string => typeof n === "string" && n.trim().length > 0);
    }
  } catch (err) {
    console.warn("Could not fetch media authors from Supabase, using local/defaults:", err);
  }

  const merged = mergeUniqueAuthors(
    dbSettingsAuthors,
    cachedAuthors,
    lawyerNames,
    postAuthors,
    DEFAULT_MEDIA_AUTHORS,
  );

  try {
    localStorage.setItem(LOCAL_AUTHORS_KEY, JSON.stringify(merged));
  } catch (e) {
    void e;
  }

  return merged;
}

/**
 * إضافة كاتب جديد وحفظه في القائمة
 */
export async function addMediaAuthor(name: string): Promise<string[]> {
  const clean = name.trim();
  const existing = await fetchMediaAuthors();
  if (!clean) return existing;

  const updated = mergeUniqueAuthors([clean], existing);
  await persistAuthorsList(updated);
  return updated;
}

/**
 * إزالة كاتب من القائمة المخصصة
 */
export async function removeMediaAuthor(name: string): Promise<string[]> {
  const clean = name.trim();
  let current: string[] = [];
  try {
    const cached = localStorage.getItem(LOCAL_AUTHORS_KEY);
    if (cached) {
      const parsed: unknown = JSON.parse(cached);
      if (Array.isArray(parsed)) {
        current = parsed.filter((x): x is string => typeof x === "string");
      }
    }
  } catch (e) {
    void e;
  }
  if (current.length === 0) {
    current = await fetchMediaAuthors();
  }
  const filtered = current.filter((author) => author.trim() !== clean);
  const next = filtered.length > 0 ? filtered : [...DEFAULT_MEDIA_AUTHORS];
  await persistAuthorsList(next);
  return next;
}

/**
 * جلب مقاطع الفيديو مباشرة من جدول public.videos في Supabase
 * (تُستخدم البذور الافتراضية فقط كبديل طارئ عند تعذر الاتصال بقاعدة البيانات)
 */
export async function fetchVideos(): Promise<VideoItem[]> {
  try {
    const { data, error } = await supabase
      .from("videos")
      .select("id,title,thumbnail_url,video_url,views,created_at,description,duration")
      .order("created_at", { ascending: false });

    if (!error && Array.isArray(data)) {
      return Promise.all(
        data.map(async (v) => {
          const rawThumb = v.thumbnail_url || DEFAULT_VIDEO_THUMB;
          const resolvedThumb =
            rawThumb.startsWith("storage:") || rawThumb.includes("/storage/v1/object/")
              ? (await resolveStorageUrl(rawThumb, "banners")) || DEFAULT_VIDEO_THUMB
              : rawThumb;
          return {
            id: v.id,
            title: v.title || "مقطع فيديو قانوني",
            thumbnail_url: resolvedThumb,
            video_url: v.video_url || "",
            views: Number(v.views) || 0,
            created_at: v.created_at || new Date().toISOString(),
            description: v.description || "",
            duration: v.duration || "1:00",
          };
        }),
      );
    }
    if (error) {
      console.warn("Supabase videos fetch error, falling back to seeds:", error.message);
    }
  } catch (err) {
    console.warn("Supabase videos fetch exception, falling back to seeds:", err);
  }

  return SEED_VIDEOS;
}

/**
 * جلب المنشورات والمقالات القانونية مباشرة من جدول public.posts في Supabase
 * (تُستخدم البذور الافتراضية فقط كبديل طارئ عند تعذر الاتصال بقاعدة البيانات)
 */
export async function fetchPosts(): Promise<PostItem[]> {
  try {
    const { data, error } = await supabase
      .from("posts")
      .select("id,title,content,author_name,author_avatar,likes,created_at")
      .order("created_at", { ascending: false });

    if (!error && Array.isArray(data)) {
      return data.map((p) => ({
        id: p.id,
        title: p.title || "منشور قانوني",
        content: p.content || "",
        author_name: p.author_name || "مستشار المنصة",
        author_avatar: p.author_avatar || "",
        likes: Number(p.likes) || 0,
        created_at: p.created_at || new Date().toISOString(),
      }));
    }
    if (error) {
      console.warn("Supabase posts fetch error, falling back to seeds:", error.message);
    }
  } catch (err) {
    console.warn("Supabase posts fetch exception, falling back to seeds:", err);
  }

  return SEED_POSTS;
}

/**
 * إضافة فيديو جديد مباشرة إلى قاعدة البيانات السحابية
 */
export async function createVideo(video: Omit<VideoItem, "id" | "created_at">): Promise<VideoItem> {
  const title = video.title.trim();
  const videoUrl = video.video_url.trim();
  const thumbnailUrl = (video.thumbnail_url || "").trim() || DEFAULT_VIDEO_THUMB;

  if (!title) throw new Error("يرجى إدخال عنوان الفيديو.");
  if (!isSafeMediaUrl(videoUrl)) {
    throw new Error("رابط الفيديو غير صالح؛ يجب أن يبدأ بـ https:// أو http://.");
  }
  if (!isSafeMediaUrl(thumbnailUrl)) {
    throw new Error("رابط الصورة المصغرة غير صالح.");
  }

  const { data, error } = await supabase
    .from("videos")
    .insert({
      title,
      thumbnail_url: thumbnailUrl,
      video_url: videoUrl,
      views: Number(video.views) || 0,
      description: video.description?.trim() || null,
      duration: video.duration?.trim() || "1:00",
    })
    .select("id,title,thumbnail_url,video_url,views,created_at,description,duration")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "تعذّر حفظ الفيديو في قاعدة البيانات السحابية.");
  }

  return {
    id: data.id,
    title: data.title,
    thumbnail_url: data.thumbnail_url || DEFAULT_VIDEO_THUMB,
    video_url: data.video_url,
    views: Number(data.views) || 0,
    created_at: data.created_at,
    description: data.description || "",
    duration: data.duration || "1:00",
  };
}

/**
 * تعديل فيديو قائم في قاعدة البيانات السحابية
 */
export async function updateVideo(
  id: string,
  updates: Partial<Omit<VideoItem, "id" | "created_at">>,
): Promise<VideoItem> {
  const payload: {
    title?: string;
    video_url?: string;
    thumbnail_url?: string | null;
    description?: string | null;
    duration?: string | null;
  } = {};
  if (updates.title !== undefined) {
    const cleanTitle = updates.title.trim();
    if (!cleanTitle) throw new Error("عنوان الفيديو لا يمكن أن يكون فارغاً.");
    payload.title = cleanTitle;
  }
  if (updates.video_url !== undefined) {
    const cleanUrl = updates.video_url.trim();
    if (!isSafeMediaUrl(cleanUrl)) {
      throw new Error("رابط الفيديو غير صالح؛ يجب أن يبدأ بـ https:// أو http://.");
    }
    payload.video_url = cleanUrl;
  }
  if (updates.thumbnail_url !== undefined) {
    const cleanThumb = updates.thumbnail_url.trim() || DEFAULT_VIDEO_THUMB;
    if (!isSafeMediaUrl(cleanThumb)) {
      throw new Error("رابط الصورة المصغرة غير صالح.");
    }
    payload.thumbnail_url = cleanThumb;
  }
  if (updates.description !== undefined) {
    payload.description = updates.description.trim() || null;
  }
  if (updates.duration !== undefined) {
    payload.duration = updates.duration.trim() || "1:00";
  }

  const { data, error } = await supabase
    .from("videos")
    .update(payload)
    .eq("id", id)
    .select("id,title,thumbnail_url,video_url,views,created_at,description,duration")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "تعذّر تحديث بيانات الفيديو في قاعدة البيانات.");
  }

  return {
    id: data.id,
    title: data.title,
    thumbnail_url: data.thumbnail_url || DEFAULT_VIDEO_THUMB,
    video_url: data.video_url,
    views: Number(data.views) || 0,
    created_at: data.created_at,
    description: data.description || "",
    duration: data.duration || "1:00",
  };
}

/**
 * إضافة منشور قانوني جديد مباشرة إلى قاعدة البيانات السحابية
 */
export async function createPost(post: Omit<PostItem, "id" | "created_at">): Promise<PostItem> {
  const title = post.title.trim();
  const content = post.content.trim();
  const authorName = post.author_name.trim() || "مستشار المنصة";

  if (!title) throw new Error("يرجى إدخال عنوان المنشور.");
  if (!content) throw new Error("يرجى كتابة المحتوى القانوني للمقال.");

  const { data, error } = await supabase
    .from("posts")
    .insert({
      title,
      content,
      author_name: authorName,
      author_avatar: post.author_avatar?.trim() || null,
      likes: Number(post.likes) || 0,
    })
    .select("id,title,content,author_name,author_avatar,likes,created_at")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "تعذّر نشر المقال في قاعدة البيانات السحابية.");
  }

  return {
    id: data.id,
    title: data.title,
    content: data.content,
    author_name: data.author_name,
    author_avatar: data.author_avatar || "",
    likes: Number(data.likes) || 0,
    created_at: data.created_at,
  };
}

/**
 * تعديل منشور قانوني قائم في قاعدة البيانات السحابية
 */
export async function updatePost(
  id: string,
  updates: Partial<Omit<PostItem, "id" | "created_at">>,
): Promise<PostItem> {
  const payload: {
    title?: string;
    content?: string;
    author_name?: string;
    author_avatar?: string | null;
  } = {};
  if (updates.title !== undefined) {
    const cleanTitle = updates.title.trim();
    if (!cleanTitle) throw new Error("عنوان المنشور لا يمكن أن يكون فارغاً.");
    payload.title = cleanTitle;
  }
  if (updates.content !== undefined) {
    const cleanContent = updates.content.trim();
    if (!cleanContent) throw new Error("محتوى المنشور لا يمكن أن يكون فارغاً.");
    payload.content = cleanContent;
  }
  if (updates.author_name !== undefined) {
    payload.author_name = updates.author_name.trim() || "مستشار المنصة";
  }
  if (updates.author_avatar !== undefined) {
    payload.author_avatar = updates.author_avatar.trim() || null;
  }

  const { data, error } = await supabase
    .from("posts")
    .update(payload)
    .eq("id", id)
    .select("id,title,content,author_name,author_avatar,likes,created_at")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "تعذّر تحديث المنشور في قاعدة البيانات.");
  }

  return {
    id: data.id,
    title: data.title,
    content: data.content,
    author_name: data.author_name,
    author_avatar: data.author_avatar || "",
    likes: Number(data.likes) || 0,
    created_at: data.created_at,
  };
}

/**
 * حذف مقطع فيديو مباشرة من قاعدة البيانات السحابية
 */
export async function deleteVideo(id: string): Promise<void> {
  const { error } = await supabase.from("videos").delete().eq("id", id);
  if (error) {
    throw new Error(error.message || "تعذّر حذف الفيديو من قاعدة البيانات السحابية.");
  }
}

/**
 * حذف منشور قانوني مباشرة من قاعدة البيانات السحابية
 */
export async function deletePost(id: string): Promise<void> {
  const { error } = await supabase.from("posts").delete().eq("id", id);
  if (error) {
    throw new Error(error.message || "تعذّر حذف المنشور من قاعدة البيانات السحابية.");
  }
}

/**
 * فحص هل المنشور معجب به محلياً (تفضيل متصفح لتفادي التكرار فقط)
 */
export function isPostLikedLocally(postId: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    const list: unknown = JSON.parse(localStorage.getItem(LIKED_POSTS_KEY) || "[]");
    return Array.isArray(list) && list.includes(postId);
  } catch {
    return false;
  }
}

/**
 * تبديل الإعجاب بالمنشور (تحديث سحابي مباشر + حفظ علامة الإعجاب للمتصفح)
 */
export async function togglePostLike(
  postId: string,
  currentLikes: number,
): Promise<{ isLiked: boolean; newLikes: number }> {
  const alreadyLiked = isPostLikedLocally(postId);
  const isLiked = !alreadyLiked;
  const newLikes = Math.max(0, currentLikes + (isLiked ? 1 : -1));

  try {
    const list: string[] = JSON.parse(localStorage.getItem(LIKED_POSTS_KEY) || "[]");
    const updated = isLiked ? [...list, postId] : list.filter((id) => id !== postId);
    localStorage.setItem(LIKED_POSTS_KEY, JSON.stringify(updated));
  } catch (e) {
    void e;
  }

  try {
    await supabase.from("posts").update({ likes: newLikes }).eq("id", postId);
  } catch (err) {
    void err;
  }

  return { isLiked, newLikes };
}

/**
 * زيادة عداد المشاهدات للفيديو في قاعدة البيانات
 */
export async function incrementVideoViews(videoId: string, currentViews: number): Promise<number> {
  const newViews = currentViews + 1;

  try {
    await supabase.from("videos").update({ views: newViews }).eq("id", videoId);
  } catch (err) {
    void err;
  }

  return newViews;
}

/**
 * تحويل أي رابط يوتيوب (بما فيها الشورتات) إلى رابط Embed جاهز
 */
export function getYouTubeEmbedUrl(url: string): string | null {
  if (!url) return null;

  // YouTube Shorts: https://www.youtube.com/shorts/VIDEO_ID
  const shortsMatch = url.match(/youtube\.com\/shorts\/([a-zA-Z0-9_-]+)/i);
  if (shortsMatch && shortsMatch[1]) {
    return `https://www.youtube-nocookie.com/embed/${shortsMatch[1]}?autoplay=1&rel=0&modestbranding=1&playsinline=1`;
  }

  // Standard YouTube: https://www.youtube.com/watch?v=VIDEO_ID
  const standardMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]+)/i,
  );
  if (standardMatch && standardMatch[1]) {
    return `https://www.youtube-nocookie.com/embed/${standardMatch[1]}?autoplay=1&rel=0&modestbranding=1&playsinline=1`;
  }

  return null;
}
