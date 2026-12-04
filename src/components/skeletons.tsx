// Placeholders shown while a page loads, shaped like the page that is coming,
// so nothing jumps around when the real content arrives.

function Bone({ className = "" }: { className?: string }) {
  return <div className={`skeleton rounded-lg ${className}`} />;
}

function Frame({ children, label = "Loading" }: { children: React.ReactNode; label?: string }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">{label}…</span>
      {children}
    </div>
  );
}

function CardBox({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-zinc-200/80 bg-white p-5 ${className}`}>{children}</div>;
}

/** A heading line and a description line, like PageHeader. */
export function HeaderSkeleton() {
  return (
    <div className="mb-6 space-y-2">
      <Bone className="h-8 w-48" />
      <Bone className="h-5 w-72 max-w-full" />
    </div>
  );
}

/** Home: greeting and the big tiles. */
export function HomeSkeleton() {
  return (
    <Frame>
      <div className="space-y-6">
        <div className="space-y-2">
          <Bone className="h-5 w-28" />
          <Bone className="h-9 w-64 max-w-full" />
          <Bone className="h-5 w-40" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <CardBox key={i} className="flex items-center gap-4 sm:flex-col sm:items-start">
              <Bone className="h-14 w-14 rounded-xl" />
              <div className="flex-1 space-y-2 sm:w-full">
                <Bone className="h-6 w-32" />
                <Bone className="h-4 w-44 max-w-full" />
              </div>
            </CardBox>
          ))}
        </div>
      </div>
    </Frame>
  );
}

/** A list of cards (clients, branches, staff, forms, open links). */
export function ListSkeleton({ rows = 5, search = false }: { rows?: number; search?: boolean }) {
  return (
    <Frame>
      <div className="space-y-4">
        {search && (
          <div className="flex gap-2">
            <Bone className="h-12 flex-1 rounded-xl" />
            <Bone className="h-12 w-24 rounded-xl" />
          </div>
        )}
        <div className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-white">
          {Array.from({ length: rows }, (_, i) => (
            <div key={i} className="flex items-center justify-between gap-4 border-b border-zinc-100 px-5 py-4 last:border-0">
              <div className="flex items-center gap-3">
                <Bone className="h-10 w-10 rounded-full" />
                <div className="space-y-2">
                  <Bone className="h-5 w-40" />
                  <Bone className="h-4 w-28" />
                </div>
              </div>
              <Bone className="hidden h-5 w-32 sm:block" />
            </div>
          ))}
        </div>
      </div>
    </Frame>
  );
}

/** Messages: a few message cards with a big button. */
export function MessagesSkeleton() {
  return (
    <Frame>
      <div className="space-y-4">
        <div className="flex gap-2">
          <Bone className="h-10 w-28 rounded-full" />
          <Bone className="h-10 w-28 rounded-full" />
        </div>
        {[0, 1].map((i) => (
          <CardBox key={i} className="space-y-3">
            <div className="flex justify-between gap-4">
              <div className="space-y-2">
                <Bone className="h-6 w-48" />
                <Bone className="h-4 w-60 max-w-full" />
              </div>
              <Bone className="hidden h-8 w-40 rounded-full sm:block" />
            </div>
            <Bone className="h-24 w-full" />
            <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
              <Bone className="h-14 w-full rounded-xl" />
              <Bone className="h-14 w-full rounded-xl sm:w-40" />
            </div>
          </CardBox>
        ))}
      </div>
    </Frame>
  );
}

/** Reports: period chips, number cards, a chart and two tables. */
export function ReportsSkeleton() {
  return (
    <Frame>
      <div className="space-y-6">
        <div className="flex flex-wrap gap-2">
          {[0, 1, 2, 3].map((i) => (
            <Bone key={i} className="h-10 w-28 rounded-full" />
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <CardBox key={i} className="space-y-2 p-4">
              <Bone className="h-4 w-20" />
              <Bone className="h-8 w-24" />
            </CardBox>
          ))}
        </div>
        <CardBox>
          <Bone className="mb-4 h-6 w-36" />
          <div className="flex h-40 items-end gap-1">
            {[40, 70, 30, 90, 55, 65, 20, 80, 45, 60, 35, 75].map((h, i) => (
              <div key={i} className="skeleton flex-1 rounded-t" style={{ height: `${h}%` }} />
            ))}
          </div>
        </CardBox>
      </div>
    </Frame>
  );
}

/** A record page: header, a details card and a couple of sections. */
export function DetailSkeleton() {
  return (
    <Frame>
      <HeaderSkeleton />
      <div className="space-y-6">
        <CardBox className="grid gap-4 sm:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="space-y-2">
              <Bone className="h-4 w-24" />
              <Bone className="h-5 w-36" />
            </div>
          ))}
        </CardBox>
        {[0, 1].map((i) => (
          <CardBox key={i} className="space-y-3">
            <Bone className="h-6 w-32" />
            <Bone className="h-5 w-full" />
            <Bone className="h-5 w-4/5" />
            <Bone className="h-5 w-3/5" />
          </CardBox>
        ))}
      </div>
    </Frame>
  );
}

/** An edit form: labels and input boxes. */
export function FormSkeleton({ fields = 6 }: { fields?: number }) {
  return (
    <Frame>
      <div className="space-y-6">
        <CardBox className="grid gap-5 sm:grid-cols-2">
          {Array.from({ length: fields }, (_, i) => (
            <div key={i} className="space-y-2">
              <Bone className="h-5 w-28" />
              <Bone className="h-12 w-full rounded-xl" />
            </div>
          ))}
        </CardBox>
        <Bone className="h-12 w-36 rounded-xl" />
      </div>
    </Frame>
  );
}

/** Big choice buttons (New client). */
export function ChoicesSkeleton() {
  return (
    <Frame>
      <CardBox className="space-y-5">
        <Bone className="h-6 w-64 max-w-full" />
        <div className="grid gap-4 sm:grid-cols-2">
          {[0, 1].map((i) => (
            <div key={i} className="flex items-center gap-4 rounded-2xl border-2 border-zinc-200 p-5">
              <Bone className="h-14 w-14 rounded-xl" />
              <div className="flex-1 space-y-2">
                <Bone className="h-6 w-36" />
                <Bone className="h-4 w-full" />
              </div>
            </div>
          ))}
        </div>
      </CardBox>
    </Frame>
  );
}

/** The client's consent form or Pass while it loads. */
export function PublicPageSkeleton() {
  return (
    <Frame>
      <div className="space-y-5">
        <div className="space-y-2">
          <Bone className="h-4 w-40" />
          <Bone className="h-8 w-72 max-w-full" />
        </div>
        <CardBox className="space-y-4">
          <Bone className="h-6 w-56" />
          <Bone className="h-5 w-full" />
          <Bone className="h-5 w-full" />
          <Bone className="h-5 w-3/4" />
          <Bone className="h-14 w-full rounded-xl sm:w-64" />
        </CardBox>
      </div>
    </Frame>
  );
}
