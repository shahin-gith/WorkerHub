import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import {
  LogIn,
  MessageSquare,
  Plus,
  Search,
  Send,
  SmilePlus,
  Trash2,
  X,
} from 'lucide-react';
import {
  CommunityPost,
  DiscordEmojiKey,
  Language,
  PostCategory,
  PostComment,
  PostReaction,
} from '../../types';
import { db } from '../../services/firebase';
import { handleFirestoreError, OperationType } from '../../services/firestoreErrors';

interface CommunityViewProps {
  language: Language;
  user: User | null;
  authReady: boolean;
  onSignIn: () => Promise<void>;
}

const POST_CATEGORIES: Array<{ id: PostCategory; label: string; labelBn: string }> = [
  { id: 'general', label: 'General', labelBn: 'সাধারণ' },
  { id: 'work_tips', label: 'Work & Site Tips', labelBn: 'কাজের পরামর্শ' },
  { id: 'housing', label: 'Dorm & Housing', labelBn: 'ডর্ম ও বাসা' },
  { id: 'food_hangout', label: 'Food & Hangout', labelBn: 'খাবার ও আড্ডা' },
  { id: 'question', label: 'Ask Question', labelBn: 'প্রশ্ন ও উত্তর' },
  { id: 'safety', label: 'Safety Alert', labelBn: 'নিরাপত্তা' },
];

const DISCORD_EMOJIS: Array<{ key: DiscordEmojiKey; emoji: string; label: string }> = [
  { key: 'thumbsup', emoji: '👍', label: 'Like' },
  { key: 'heart', emoji: '❤️', label: 'Love' },
  { key: 'fire', emoji: '🔥', label: 'Fire' },
  { key: 'laugh', emoji: '😂', label: 'Haha' },
  { key: 'pray', emoji: '🤲', label: 'Dua / Thanks' },
  { key: 'clap', emoji: '👏', label: 'Support' },
];

function formatRelativeTime(ms: number): string {
  if (!ms) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

interface PostCardProps {
  post: CommunityPost;
  language: Language;
  user: User | null;
  onSignIn: () => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
}

const PostCard: React.FC<PostCardProps> = ({
  post,
  language,
  user,
  onSignIn,
  onDeletePost,
}) => {
  const [reactions, setReactions] = useState<PostReaction[]>([]);
  const [comments, setComments] = useState<PostComment[]>([]);
  const [showComments, setShowComments] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [reactingKey, setReactingKey] = useState<DiscordEmojiKey | null>(null);

  useEffect(() => {
    const reactPath = `posts/${post.id}/reactions`;
    const unsubReact = onSnapshot(
      collection(db, 'posts', post.id, 'reactions'),
      (snap) => {
        const list: PostReaction[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            postId: String(data.postId || post.id),
            userId: String(data.userId || ''),
            userName: String(data.userName || 'Member'),
            emojiKey: data.emojiKey as DiscordEmojiKey,
            createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
          };
        });
        setReactions(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, reactPath);
      }
    );

    const commentPath = `posts/${post.id}/comments`;
    const unsubComment = onSnapshot(
      query(collection(db, 'posts', post.id, 'comments'), orderBy('createdAt', 'asc')),
      (snap) => {
        const list: PostComment[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            postId: String(data.postId || post.id),
            authorId: String(data.authorId || ''),
            authorName: String(data.authorName || 'Member'),
            authorPhotoUrl: data.authorPhotoUrl ? String(data.authorPhotoUrl) : undefined,
            content: String(data.content || ''),
            createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
          };
        });
        setComments(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, commentPath);
      }
    );

    return () => {
      unsubReact();
      unsubComment();
    };
  }, [post.id]);

  const reactionSummary = useMemo(() => {
    return DISCORD_EMOJIS.map((item) => {
      const matching = reactions.filter((r) => r.emojiKey === item.key);
      const userReacted = Boolean(user && matching.some((r) => r.userId === user.uid));
      return {
        ...item,
        count: matching.length,
        userReacted,
      };
    });
  }, [reactions, user]);

  const activeReactions = reactionSummary.filter((r) => r.count > 0);

  const handleToggleReaction = async (emojiKey: DiscordEmojiKey) => {
    if (!user) {
      await onSignIn();
      return;
    }
    setReactingKey(emojiKey);
    setShowPicker(false);
    const reactionId = `${user.uid}_${emojiKey}`;
    const docPath = `posts/${post.id}/reactions/${reactionId}`;
    const existing = reactions.find((r) => r.id === reactionId);

    try {
      if (existing) {
        await deleteDoc(doc(db, 'posts', post.id, 'reactions', reactionId));
      } else {
        await setDoc(doc(db, 'posts', post.id, 'reactions', reactionId), {
          postId: post.id,
          userId: user.uid,
          userName: (user.displayName || 'WorkerHub Member').slice(0, 100),
          emojiKey,
          createdAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, existing ? OperationType.DELETE : OperationType.CREATE, docPath);
    } finally {
      setReactingKey(null);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      await onSignIn();
      return;
    }
    const clean = commentText.trim().slice(0, 1200);
    if (!clean) return;

    setSubmittingComment(true);
    const colPath = `posts/${post.id}/comments`;
    try {
      await addDoc(collection(db, 'posts', post.id, 'comments'), {
        postId: post.id,
        authorId: user.uid,
        authorName: (user.displayName || 'WorkerHub Member').slice(0, 100),
        ...(user.photoURL ? { authorPhotoUrl: user.photoURL.slice(0, 500) } : {}),
        content: clean,
        createdAt: serverTimestamp(),
      });
      setCommentText('');
      setShowComments(true);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, colPath);
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    const docPath = `posts/${post.id}/comments/${commentId}`;
    try {
      await deleteDoc(doc(db, 'posts', post.id, 'comments', commentId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, docPath);
    }
  };

  const categoryMeta = POST_CATEGORIES.find((c) => c.id === post.category);
  const canDeletePost = Boolean(user && user.uid === post.authorId);

  return (
    <article className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3.5">
      {/* Top Meta & Author Row */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {post.authorPhotoUrl ? (
            <img
              src={post.authorPhotoUrl}
              alt={post.authorName}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 font-bold text-xs flex items-center justify-center shrink-0">
              {post.authorName.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
              {post.authorName}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
              <span>
                {categoryMeta
                  ? language === 'bn'
                    ? categoryMeta.labelBn
                    : categoryMeta.label
                  : post.category}
              </span>
              <span aria-hidden="true">·</span>
              <span>{formatRelativeTime(post.createdAtMs)}</span>
            </div>
          </div>
        </div>

        {canDeletePost && (
          <button
            type="button"
            onClick={() => onDeletePost(post.id)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            title="Delete post"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Post Title & Content */}
      <div className="space-y-1.5">
        <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
          {post.title}
        </h3>
        <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-line leading-relaxed">
          {post.content}
        </p>
      </div>

      {/* Discord-Style Reaction Bar & Comments Toggle */}
      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center flex-wrap gap-1.5 relative">
          {activeReactions.map((r) => (
            <button
              key={r.key}
              type="button"
              disabled={reactingKey === r.key}
              onClick={() => handleToggleReaction(r.key)}
              title={`${r.label} — click to toggle`}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors tabular-nums ${
                r.userReacted
                  ? 'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-400 dark:border-indigo-600 text-indigo-700 dark:text-indigo-300'
                  : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
              }`}
            >
              <span>{r.emoji}</span>
              <span>{r.count}</span>
            </button>
          ))}

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowPicker(!showPicker)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Add reaction"
            >
              <SmilePlus className="w-3.5 h-3.5" />
              {activeReactions.length === 0 && (
                <span>{language === 'bn' ? 'রিঅ্যাক্ট' : 'React'}</span>
              )}
            </button>

            {showPicker && (
              <div className="absolute left-0 bottom-full mb-1.5 z-20 flex items-center gap-1 p-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xl">
                {DISCORD_EMOJIS.map((item) => {
                  const mine = reactions.some(
                    (r) => r.emojiKey === item.key && r.userId === user?.uid
                  );
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleToggleReaction(item.key)}
                      title={item.label}
                      className={`w-8 h-8 rounded-lg flex items-center justify-center text-base hover:bg-slate-100 dark:hover:bg-slate-700 transition-transform active:scale-90 ${
                        mine ? 'bg-indigo-50 dark:bg-indigo-950/60 ring-1 ring-indigo-400' : ''
                      }`}
                    >
                      {item.emoji}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowComments(!showComments)}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors tabular-nums"
        >
          <MessageSquare className="w-3.5 h-3.5 text-amber-500" />
          <span>
            {comments.length}{' '}
            {language === 'bn'
              ? 'মন্তব্য'
              : comments.length === 1
                ? 'Comment'
                : 'Comments'}
          </span>
        </button>
      </div>

      {/* Expandable Comments Section */}
      {showComments && (
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
          {comments.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {language === 'bn'
                ? 'এখনো কোনো মন্তব্য নেই। প্রথম মন্তব্য লিখুন!'
                : 'No comments yet. Start the discussion below.'}
            </p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {comments.map((c) => {
                const canDeleteComment = Boolean(user && user.uid === c.authorId);
                return (
                  <div
                    key={c.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 text-xs flex items-start justify-between gap-2"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-slate-900 dark:text-white">
                          {c.authorName}
                        </span>
                        <span aria-hidden="true" className="text-slate-400">
                          ·
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {formatRelativeTime(c.createdAtMs)}
                        </span>
                      </div>
                      <p className="text-slate-700 dark:text-slate-300 whitespace-pre-line break-words">
                        {c.content}
                      </p>
                    </div>
                    {canDeleteComment && (
                      <button
                        type="button"
                        onClick={() => handleDeleteComment(c.id)}
                        className="text-slate-400 hover:text-rose-500 p-1 shrink-0"
                        title="Delete comment"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {user ? (
            <form onSubmit={handleAddComment} className="flex items-center gap-2">
              <input
                type="text"
                maxLength={1200}
                placeholder={
                  language === 'bn' ? 'মন্তব্য লিখুন...' : 'Write a comment...'
                }
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                className="flex-1 min-w-0 px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              />
              <button
                type="submit"
                disabled={submittingComment || !commentText.trim()}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-slate-950 text-xs font-bold shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{language === 'bn' ? 'পাঠান' : 'Send'}</span>
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <LogIn className="w-3.5 h-3.5 text-amber-500" />
              <span>
                {language === 'bn'
                  ? 'মন্তব্য করতে Google দিয়ে লগইন করুন'
                  : 'Sign in with Google to comment'}
              </span>
            </button>
          )}
        </div>
      )}
    </article>
  );
};

export const CommunityView: React.FC<CommunityViewProps> = ({
  language,
  user,
  authReady,
  onSignIn,
}) => {
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | PostCategory>('all');

  const [showComposer, setShowComposer] = useState(false);
  const [newCategory, setNewCategory] = useState<PostCategory>('general');
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [submittingPost, setSubmittingPost] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const q = query(collection(db, 'posts'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: CommunityPost[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            authorId: String(data.authorId || ''),
            authorName: String(data.authorName || 'Member'),
            authorPhotoUrl: data.authorPhotoUrl ? String(data.authorPhotoUrl) : undefined,
            category: (data.category || 'general') as PostCategory,
            title: String(data.title || ''),
            content: String(data.content || ''),
            createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
            updatedAtMs: data.updatedAt?.toMillis ? data.updatedAt.toMillis() : Date.now(),
          };
        });
        setPosts(list);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'posts');
      }
    );
    return () => unsub();
  }, []);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((p) => {
      if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.content.toLowerCase().includes(q) ||
        p.authorName.toLowerCase().includes(q)
      );
    });
  }, [posts, searchQuery, selectedCategory]);

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      await onSignIn();
      return;
    }

    const title = newTitle.trim().slice(0, 140);
    const content = newContent.trim().slice(0, 3000);
    if (title.length < 2 || content.length < 2) {
      setFormError('Please enter at least 2 characters for both title and post message.');
      return;
    }

    setFormError(null);
    setSubmittingPost(true);
    try {
      await addDoc(collection(db, 'posts'), {
        authorId: user.uid,
        authorName: (user.displayName || 'WorkerHub Member').slice(0, 100),
        ...(user.photoURL ? { authorPhotoUrl: user.photoURL.slice(0, 500) } : {}),
        category: newCategory,
        title,
        content,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNewTitle('');
      setNewContent('');
      setShowComposer(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'posts');
    } finally {
      setSubmittingPost(false);
    }
  };

  const handleDeletePost = async (postId: string) => {
    try {
      await deleteDoc(doc(db, 'posts', postId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `posts/${postId}`);
    }
  };

  return (
    <div className="space-y-5 pb-24 max-w-5xl mx-auto px-4 sm:px-6 pt-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            {language === 'bn' ? 'কমিউনিটি পোস্ট ও আলোচনা' : 'Community Posts'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {language === 'bn'
              ? 'যেকোনো বিষয়ে পোস্ট করুন, মন্তব্য করুন এবং ডিসকর্ড স্টাইলে ইমোজি রিঅ্যাক্ট দিন।'
              : 'Share updates, ask questions, comment, and react with Discord-style emojis.'}
          </p>
        </div>

        {user ? (
          <button
            type="button"
            onClick={() => setShowComposer(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold shadow-xs whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>{language === 'bn' ? 'নতুন পোস্ট লিখুন' : 'Create Post'}</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={!authReady}
            onClick={onSignIn}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-bold shadow-xs whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <LogIn className="w-4 h-4" />
            <span>
              {language === 'bn' ? 'পোস্ট করতে Google লগইন করুন' : 'Sign in with Google to Post'}
            </span>
          </button>
        )}
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              language === 'bn'
                ? 'পোস্ট, টপিক বা লেখকের নাম খুঁজুন...'
                : 'Search posts, questions, or authors...'
            }
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              selectedCategory === 'all'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {language === 'bn' ? 'সব পোস্ট' : 'All Posts'}
          </button>
          {POST_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                selectedCategory === cat.id
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {language === 'bn' ? cat.labelBn : cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Create Post Modal */}
      {showComposer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <form
            onSubmit={handleCreatePost}
            className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {language === 'bn' ? 'নতুন কমিউনিটি পোস্ট' : 'Create Community Post'}
              </h2>
              <button
                type="button"
                onClick={() => setShowComposer(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
                {formError}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {language === 'bn' ? 'বিভাগ' : 'Category'}
              </label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as PostCategory)}
                className="w-full px-3 py-2 text-xs font-semibold rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              >
                {POST_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {language === 'bn' ? c.labelBn : c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {language === 'bn' ? 'শিরোনাম' : 'Post Title'}
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={140}
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder={
                  language === 'bn'
                    ? 'যেমন: জুরং ইস্টে ভালো ও সস্তা বাংলা খাবার কোথায়?'
                    : 'e.g. Best affordable halal/Bengali food near Jurong East MRT?'
                }
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {language === 'bn' ? 'বিস্তারিত লিখুন' : 'Message'}
              </label>
              <textarea
                rows={4}
                required
                minLength={2}
                maxLength={3000}
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                placeholder={
                  language === 'bn'
                    ? 'আপনার তথ্য, প্রশ্ন বা অভিজ্ঞতা শেয়ার করুন...'
                    : 'Share tips, ask questions, or discuss with fellow workers...'
                }
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowComposer(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                {language === 'bn' ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={submittingPost}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-slate-950 text-xs font-bold"
              >
                {submittingPost
                  ? 'Posting...'
                  : language === 'bn'
                    ? 'পোস্ট প্রকাশ করুন'
                    : 'Publish Post'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Feed List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-36 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse"
            />
          ))}
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center space-y-3">
          <MessageSquare className="w-8 h-8 text-slate-400 mx-auto" />
          <div className="text-sm font-bold text-slate-900 dark:text-white">
            {language === 'bn' ? 'এখনো কোনো পোস্ট নেই' : 'No community posts yet'}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {language === 'bn'
              ? 'প্রথম পোস্টটি আপনিই লিখুন এবং সবার সাথে অভিজ্ঞতা শেয়ার করুন।'
              : 'Be the first to share a question, tip, or update with the WorkerHub Singapore community.'}
          </p>
          <button
            type="button"
            onClick={user ? () => setShowComposer(true) : onSignIn}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold"
          >
            <Plus className="w-4 h-4" />
            <span>
              {user
                ? language === 'bn'
                  ? 'প্রথম পোস্ট লিখুন'
                  : 'Write First Post'
                : language === 'bn'
                  ? 'লগইন করে পোস্ট লিখুন'
                  : 'Sign in with Google to Post'}
            </span>
          </button>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredPosts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              language={language}
              user={user}
              onSignIn={onSignIn}
              onDeletePost={handleDeletePost}
            />
          ))}
        </div>
      )}
    </div>
  );
};
