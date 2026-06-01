export interface Article {
  id?: string;
  title: string;
  url: string;
  content: string;
  source: string;
  publishedAt: string;
  summary?: string;
  pmUseCase?: string;
  whyItMatters?: string;
}

interface ArticleCardProps {
  article: Article;
  onClick: (article: Article) => void;
}

function summaryPreview(text: string): string {
  const lines = text.split("\n").filter((l) => l.trim() !== "");
  const slice = lines.slice(0, 3);
  const preview = slice.join("\n");
  if (lines.length > 3 || preview.length > 150) {
    return preview.slice(0, 150) + "...";
  }
  return preview;
}

export function ArticleCard({ article, onClick }: ArticleCardProps) {
  const preview = summaryPreview(article.summary ?? article.content);

  return (
    <article
      onClick={() => onClick(article)}
      className="flex cursor-pointer flex-col rounded-lg border border-border bg-background p-6 shadow-[0_1px_0_rgb(0_0_0_/_0.02)] transition hover:border-primary/50"
    >
      <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        {article.source}
      </span>
      <h3 className="mt-2 text-lg font-semibold leading-snug tracking-tight">
        {article.title}
      </h3>
      <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
        {preview}
      </p>
      <div className="mt-auto flex items-center justify-between pt-5">
        <span className="text-xs text-muted-foreground">
          {new Date(article.publishedAt).toLocaleDateString()}
        </span>
        <span className="text-sm font-medium text-foreground">
          Read more →
        </span>
      </div>
    </article>
  );
}
