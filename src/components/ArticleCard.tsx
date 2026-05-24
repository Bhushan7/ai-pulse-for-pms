export interface Article {
  title: string;
  url: string;
  content: string;
  source: string;
  publishedAt: string;
}

interface ArticleCardProps {
  article: Article;
  onClick: (article: Article) => void;
}

export function ArticleCard({ article, onClick }: ArticleCardProps) {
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
      <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
        {article.content}
      </p>
      <div className="mt-auto flex items-center justify-between pt-5">
        <span className="text-xs text-muted-foreground">
          {new Date(article.publishedAt).toLocaleDateString()}
        </span>
        <span className="text-sm font-medium text-foreground">
          Summarise →
        </span>
      </div>
    </article>
  );
}
