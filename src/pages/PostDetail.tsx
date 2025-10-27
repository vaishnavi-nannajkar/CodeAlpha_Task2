import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Navigation } from "@/components/Navigation";
import { PostCard } from "@/components/PostCard";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Loader2, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";
import type { User } from "@supabase/supabase-js";

export default function PostDetail() {
  const { postId } = useParams();
  const [user, setUser] = useState<User | null>(null);
  const [post, setPost] = useState<any>(null);
  const [comments, setComments] = useState<any[]>([]);
  const [userLiked, setUserLiked] = useState(false);
  const [newComment, setNewComment] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        navigate("/auth");
        return;
      }
      setUser(session.user);
      fetchPost(session.user.id);
    });
  }, [postId, navigate]);

  const fetchPost = async (userId: string) => {
    try {
      const { data: postData, error: postError } = await supabase
        .from("posts")
        .select(`
          *,
          profiles:user_id (username, avatar_url, full_name)
        `)
        .eq("id", postId)
        .single();

      if (postError) throw postError;
      setPost(postData);

      const { data: likeData } = await supabase
        .from("likes")
        .select("id")
        .eq("post_id", postId)
        .eq("user_id", userId)
        .maybeSingle();

      setUserLiked(!!likeData);

      const { data: commentsData } = await supabase
        .from("comments")
        .select(`
          *,
          profiles:user_id (username, avatar_url, full_name)
        `)
        .eq("post_id", postId)
        .order("created_at", { ascending: false });

      setComments(commentsData || []);
    } catch (error) {
      console.error("Error fetching post:", error);
      toast({ title: "Failed to load post", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newComment.trim()) return;

    setSubmitting(true);
    try {
      const { error } = await supabase.from("comments").insert({
        post_id: postId,
        user_id: user.id,
        content: newComment.trim(),
      });

      if (error) throw error;

      setNewComment("");
      fetchPost(user.id);
      toast({ title: "Comment added!" });
    } catch (error: any) {
      toast({
        title: error.message || "Failed to add comment",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      await supabase.from("comments").delete().eq("id", commentId);
      toast({ title: "Comment deleted" });
      fetchPost(user?.id || "");
    } catch (error) {
      toast({ title: "Failed to delete comment", variant: "destructive" });
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navigation currentUserId={user?.id} />
      <main className="container mx-auto px-4 py-8 max-w-2xl">
        {post && (
          <PostCard
            post={post}
            currentUserId={user?.id}
            userLiked={userLiked}
            onDelete={() => navigate("/")}
          />
        )}

        <Card className="mt-6 p-6">
          <h2 className="text-xl font-bold mb-4">Comments</h2>
          <form onSubmit={handleAddComment} className="mb-6">
            <Textarea
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="Write a comment..."
              className="mb-2"
            />
            <Button type="submit" disabled={submitting || !newComment.trim()}>
              {submitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Posting...
                </>
              ) : (
                "Post Comment"
              )}
            </Button>
          </form>

          <div className="space-y-4">
            {comments.length === 0 ? (
              <p className="text-center text-muted-foreground py-4">
                No comments yet. Be the first!
              </p>
            ) : (
              comments.map((comment) => (
                <div key={comment.id} className="flex gap-3 p-3 rounded-lg bg-muted/50">
                  <Avatar
                    className="cursor-pointer"
                    onClick={() => navigate(`/profile/${comment.user_id}`)}
                  >
                    <AvatarImage src={comment.profiles.avatar_url || undefined} />
                    <AvatarFallback>
                      {comment.profiles.username[0].toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <div>
                        <p
                          className="font-semibold cursor-pointer hover:text-primary"
                          onClick={() => navigate(`/profile/${comment.user_id}`)}
                        >
                          {comment.profiles.full_name || comment.profiles.username}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(comment.created_at), {
                            addSuffix: true,
                          })}
                        </p>
                      </div>
                      {user?.id === comment.user_id && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteComment(comment.id)}
                          className="hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                    <p className="mt-1">{comment.content}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </main>
    </div>
  );
}
