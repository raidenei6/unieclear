Database = Supabase


# Next.js MVC Architecture with Role-Based Access Control
# Since im using supabase i think there's a changes to the API because im only using supbase

This document defines a scalable MVC-aligned pattern for a Next.js App Router application with strict separation of concerns, proper use of React Server Components (RSC), Client Components, hydration boundaries, and role-based access control.

---

# 1. Architecture Overview

- **Controller**: `app/**/page.tsx` (Server Component) - Fetches data from API routes, passes to views
- **Views**: `components/**` (Client Components when interactive) - Handle UI interactions
- **Models**: `app/api/<role>/<feature>/route.ts` (Next.js API Routes) - Handle data fetching, auth, validation, and backend API calls
- **Server Actions**: `lib/actions/**.ts` - Handle mutations with auth guards
- **Validators**: `lib/validators/**` - Zod schemas for input validation
- **Middleware**: `lib/middleware/**` - Auth guards for different roles

Key Rules:
- Views NEVER call API routes directly
- Controllers orchestrate all data flow — both data fetching AND action wiring
- Controllers call internal API routes (not external backend directly)
- API routes handle auth, validation, and backend API calls
- Server Actions handle mutations with auth guards
- Hydration is isolated to interactive components
- Use ISR caching for read-heavy endpoints
- Shared components in `components/shared/` and Feature-specific views in `_components/` receive action callbacks as props from the controller; they never import server actions directly

---

# 2. Folder Structure

```
/app
  /api                       # Model layer - Next.js API Routes
    /<role>                  # Role-based API routes
      /<feature>
        route.ts             # GET/POST/PUT/DELETE handlers
        /[id]
          route.ts           # Dynamic routes for single items
  /<role>                    # Role-based routes (admin, tour-guide, tour-operator, etc.)
    /<feature>
      page.tsx               # RSC controller
      loading.tsx            # Skeleton UI
      error.tsx              # Error boundary
      _components/           # Feature-specific views
        <feature>-view.tsx   # Client component with hydration boundary
        <feature>-search.tsx # Search/filter controls
        <feature>-table.tsx  # Data table
/components
  /shared                    # Components shared across roles
    /<role1>/
    /<role2>/
    /<role3>/
  /ui                        # Shadcn/ui components
/lib
  /actions                   # Server Actions for mutations
    <role>-<feature>-actions.ts
  /validators                # Zod schemas
    <feature>.ts
  /middleware                # Auth guards
    admin-auth.ts
    auth.ts
  constants.ts               # Application constants
  auth.ts                    # Authentication utilities
  server-api.ts              # API fetch wrapper (for backend API calls)
  logging.ts                 # Error logging
/types                       # TypeScript definitions
```

---

# 3. Model Layer (Next.js API Routes)

The model layer is implemented as Next.js API routes in `app/api/<role>/<feature>/route.ts`. These routes handle:
- Authentication and authorization
- Input validation
- Backend API calls via `serverApiFetch`
- Error handling and logging
- Response formatting
- Caching strategies

## 3.1 Standard GET Route Template

```ts
// app/api/<role>/<feature>/route.ts

import { NextRequest, NextResponse } from "next/server";
import { getSession, ROLES } from "@/lib/auth";
import { serverApiFetch } from "@/lib/server-api";
import { logServerError } from "@/lib/logging";
import type { FeatureData } from "@/types/shared-types";

export async function GET(req: NextRequest) {
  // Auth check
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Role check (optional - remove if not role-specific)
  if (session.role !== ROLES.<ROLE>) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    // Build query params from request
    const sp = req.nextUrl.searchParams;
    const params = new URLSearchParams();
    if (sp.get("q")) params.set("q", sp.get("q")!);
    if (sp.get("status")) params.set("status", sp.get("status")!);
    if (sp.get("limit")) params.set("limit", sp.get("limit")!);

    // Call backend API
    const data = await serverApiFetch<{ data?: FeatureData[] }>(
      `/backend-endpoint${params.size ? `?${params}` : ""}`,
      { method: "GET" }
    );

    return NextResponse.json(data);
  } catch (error) {
    logServerError("api.<role>.<feature>.list", error, { uid: session.uid });
    return NextResponse.json({ error: "Failed to fetch features." }, { status: 500 });
  }
}
```

## 3.2 GET Route with ISR Caching

```ts
// app/api/<role>/<feature>/top-rated/route.ts

import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { serverApiFetch } from "@/lib/server-api";
import { logServerError } from "@/lib/logging";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const limit = req.nextUrl.searchParams.get("limit") || "5";

    const data = await serverApiFetch<{ data?: FeatureData[] }>(
      `/backend-endpoint/top-rated?limit=${limit}`,
      { method: "GET", next: { revalidate: 300, tags: ["top-features"] } }
    );

    const response = NextResponse.json(data);
    response.headers.set("Cache-Control", "public, max-age=30, stale-while-revalidate=120");
    return response;
  } catch (error) {
    logServerError("api.<role>.<feature>.top-rated", error, { uid: session.uid });
    return NextResponse.json({ error: "Failed to fetch top features." }, { status: 500 });
  }
}
```

## 3.3 GET Route for Single Item

```ts
// app/api/<role>/<feature>/[id]/route.ts

import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { serverApiFetch } from "@/lib/server-api";
import { logServerError } from "@/lib/logging";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const data = await serverApiFetch<{ data: FeatureData }>(
      `/backend-endpoint/${id}`,
      { method: "GET" }
    );
    return NextResponse.json(data);
  } catch (error) {
    logServerError("api.<role>.<feature>.by_id", error, { uid: session.uid });
    return NextResponse.json({ error: "Failed to fetch feature." }, { status: 500 });
  }
}
```

## 3.4 POST Route with Validation

```ts
// app/api/<role>/<feature>/route.ts

import { NextRequest, NextResponse } from "next/server";
import { getSession, ROLES } from "@/lib/auth";
import { serverApiFetch } from "@/lib/server-api";
import { logServerError } from "@/lib/logging";
import { FeatureSchema } from "@/lib/validators/feature";
import type { FeatureData } from "@/types/shared-types";

type CreateResponse = {
  error: boolean;
  message: string;
  data: FeatureData;
};

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (session.role !== ROLES.<ROLE>) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await req.json();

    // Validate input
    const validatedData = FeatureSchema.parse(body);

    // Call backend API
    const res = await serverApiFetch<CreateResponse>("/backend-endpoint", {
      method: "POST",
      body: validatedData,
    });

    if (res.error) {
      return NextResponse.json({ error: res.message }, { status: 400 });
    }

    return NextResponse.json(res);
  } catch (error) {
    logServerError("api.<role>.<feature>.create", error, { uid: session.uid });
    return NextResponse.json({ error: "Failed to create feature." }, { status: 500 });
  }
}
```

## 3.5 PUT/PATCH Route

```ts
// app/api/<role>/<feature>/[id]/route.ts

import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { serverApiFetch } from "@/lib/server-api";
import { logServerError } from "@/lib/logging";
import { FeatureSchema } from "@/lib/validators/feature";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await req.json();

    // Validate input
    const validatedData = FeatureSchema.parse(body);

    const res = await serverApiFetch(`/backend-endpoint/${id}`, {
      method: "PUT",
      body: validatedData,
    });

    return NextResponse.json(res);
  } catch (error) {
    logServerError("api.<role>.<feature>.update", error, { uid: session.uid });
    return NextResponse.json({ error: "Failed to update feature." }, { status: 500 });
  }
}
```

## 3.6 DELETE Route

```ts
// app/api/<role>/<feature>/[id]/route.ts

import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { serverApiFetch } from "@/lib/server-api";
import { logServerError } from "@/lib/logging";

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    await serverApiFetch(`/backend-endpoint/${id}`, {
      method: "DELETE",
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    logServerError("api.<role>.<feature>.delete", error, { uid: session.uid });
    return NextResponse.json({ error: "Failed to delete feature." }, { status: 500 });
  }
}
```

---

# 4. Controller (Server Component)

Controllers fetch data by calling internal API routes and pass it to client components. Server Actions live in `lib/actions/` and are imported by the controller, then passed as props to client components.

## 4.1 Standard List Page Pattern

Most list pages follow this pattern:

```tsx
// app/<role>/<feature>/page.tsx

import { deleteFeature, updateFeature } from "@/lib/actions/<role>-feature-actions";
import { FeatureViewClient } from "./_components/feature-view";

export default async function FeaturePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;

  // Call internal API routes in parallel
  const [dataRes, topItemsRes] = await Promise.all([
    fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/<role>/<feature>?${new URLSearchParams(params)}`, {
      cache: "no-store",
    }),
    fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/<role>/<feature>/top-rated?limit=5`, {
      next: { revalidate: 300, tags: ["top-features"] },
    }),
  ]);

  const [data, topItems] = await Promise.all([
    dataRes.json(),
    topItemsRes.json(),
  ]);

  return (
    <FeatureViewClient
      initialData={data.data ?? []}
      topItems={topItems.data ?? []}
      searchParams={params}
      onDeleteFeature={deleteFeature}
      onUpdateFeature={updateFeature}
    />
  );
}
```

## 4.2 Dashboard Pattern

For dashboards with multiple widgets:

```tsx
// app/<role>/dashboard/page.tsx

export default async function DashboardPage() {
  // Call internal API routes in parallel
  const [summaryRes, topItemsRes, statusRes] = await Promise.all([
    fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/<role>/dashboard`, {
      cache: "no-store",
    }),
    fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/<role>/dashboard/top-items?limit=5`, {
      next: { revalidate: 300, tags: ["dashboard-top-items"] },
    }),
    fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/<role>/dashboard/status`, {
      cache: "no-store",
    }),
  ]);

  const [summary, topItems, status] = await Promise.all([
    summaryRes.json(),
    topItemsRes.json(),
    statusRes.json(),
  ]);

  return (
    <>
      <StatsCards data={summary.data} />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <TopItems items={topItems.data} />
        <StatusSummary data={status.data} />
      </div>
    </>
  );
}
```

## 4.3 Server Actions (Separate File)

Server Actions are defined in `lib/actions/` with proper auth guards and validation. They can either:
1. Call internal API routes (recommended for consistency)
2. Call backend API directly via `serverApiFetch` (for performance-critical operations)

```tsx
// lib/actions/<role>-feature-actions.ts

"use server";

import { revalidateTag } from "next/cache";
import { serverApiFetch } from "@/lib/server-api";
import { logServerError } from "@/lib/logging";
import { requireAuth } from "@/lib/middleware/auth"; // or requireAdmin() for admin-only
import { FeatureSchema } from "@/lib/validators/feature";
import type { FeatureData } from "@/types/shared-types";

// Option 1: Call internal API route (recommended)
export async function createFeature(data: FeatureData): Promise<void> {
  await requireAuth(); // First statement - auth guard
  FeatureSchema.parse(data); // Validate with Zod

  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/<role>/<feature>`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });

    if (!res.ok) {
      const error = await res.json();
      throw new Error(error.error || "Failed to create feature");
    }

    revalidateTag("feature-data"); // Revalidate cache
  } catch (error) {
    logServerError("feature.create", error);
    throw error;
  }
}

// Option 2: Call backend API directly (for performance)
export async function updateFeature(id: string, data: FeatureData): Promise<void> {
  await requireAuth();
  FeatureSchema.parse(data);

  try {
    await serverApiFetch(`/backend-endpoint/${id}`, {
      method: "PUT",
      body: data,
    });
    revalidateTag("feature-data");
  } catch (error) {
    logServerError("feature.update", error);
    throw error;
  }
}

export async function deleteFeature(id: string): Promise<void> {
  await requireAuth();

  try {
    await serverApiFetch(`/backend-endpoint/${id}`, {
      method: "DELETE",
    });
    revalidateTag("feature-data");
  } catch (error) {
    logServerError("feature.delete", error);
    throw error;
  }
}
```

---

# 5. Standard Fetch API Templates for Controllers

Controllers use the native `fetch` API to call internal API routes. Below are standard templates for common patterns.

## 5.1 Simple GET Request

```tsx
// For fetching data without caching
const data = await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/<role>/<feature>`, {
  cache: "no-store",
});
const result = await data.json();
```

## 5.2 GET Request with Query Parameters

```tsx
// For fetching data with filters
const params = new URLSearchParams({
  q: searchQuery,
  status: "active",
  limit: "10",
});

const data = await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/<role>/<feature>?${params}`, {
  cache: "no-store",
});
const result = await data.json();
```

## 5.3 GET Request with ISR Caching

```tsx
// For data that changes infrequently
const data = await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/<role>/<feature>/top-rated?limit=5`, {
  next: { revalidate: 300, tags: ["top-features"] },
});
const result = await data.json();
```

## 5.4 GET Request for Single Item

```tsx
// For fetching a single item by ID
const data = await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/<role>/<feature>/${id}`, {
  cache: "no-store",
});
const result = await data.json();
```

## 5.5 POST Request

```tsx
// For creating data
const res = await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/<role>/<feature>`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(payload),
});

if (!res.ok) {
  const error = await res.json();
  throw new Error(error.error || "Request failed");
}

const result = await res.json();
```

## 5.6 PUT/PATCH Request

```tsx
// For updating data
const res = await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/<role>/<feature>/${id}`, {
  method: "PUT",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(payload),
});

if (!res.ok) {
  const error = await res.json();
  throw new Error(error.error || "Request failed");
}

const result = await res.json();
```

## 5.7 DELETE Request

```tsx
// For deleting data
const res = await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/<role>/<feature>/${id}`, {
  method: "DELETE",
});

if (!res.ok) {
  const error = await res.json();
  throw new Error(error.error || "Request failed");
}
```

## 5.8 Parallel Fetches

```tsx
// For fetching multiple endpoints in parallel
const [dataRes, summaryRes] = await Promise.all([
  fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/<role>/<feature>`, {
    cache: "no-store",
  }),
  fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/<role>/dashboard`, {
    cache: "no-store",
  }),
]);

const [data, summary] = await Promise.all([
  dataRes.json(),
  summaryRes.json(),
]);
```

## 5.9 Error Handling Pattern

```tsx
// Standard error handling for fetch requests
try {
  const res = await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/<role>/<feature>`, {
    cache: "no-store",
  });

  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.error || `Request failed with status ${res.status}`);
  }

  const result = await res.json();
  return result;
} catch (error) {
  console.error("Fetch error:", error);
  throw error;
}
```

## 5.10 Helper Function for Typed Fetches

```tsx
// lib/fetch-helpers.ts

import type { FeatureData } from "@/types/shared-types";

export async function fetchFromApi<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${process.env.NEXT_PUBLIC_APP_URL}${endpoint}`;
  const res = await fetch(url, options);

  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.error || `Request failed with status ${res.status}`);
  }

  return res.json();
}

// Usage in controller
const data = await fetchFromApi<{ data: FeatureData[] }>(
  "/api/<role>/<feature>",
  { cache: "no-store" }
);
```

---

# 6. View Layer (Client Components)

Client components handle UI interactions, search/filter, and form submissions. They receive initial data from the server component.

## 6.1 Standard View Component with Search/Filter

```tsx
// app/<role>/<feature>/_components/feature-view.tsx

"use client";

import { useCallback, useRef, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FeatureSearch } from "@/components/shared/feature/feature-search";
import { FeatureTable } from "@/components/shared/feature/feature-table";
import type { FeatureData } from "@/types/shared-types";

type SearchFilters = {
  search?: string;
  status?: string;
  category?: string;
};

interface FeatureViewClientProps {
  initialData: FeatureData[];
  topItems?: FeatureData[];
  searchParams: Record<string, string | undefined>;
  isAdmin?: boolean;
  onDeleteFeature?: (id: string) => Promise<void>;
  onUpdateFeature?: (id: string, data: FeatureData) => Promise<void>;
}

export function FeatureViewClient({
  initialData,
  topItems,
  searchParams,
  isAdmin = false,
  onDeleteFeature,
  onUpdateFeature,
}: FeatureViewClientProps) {
  const router = useRouter();
  const params = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const filterDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const pushParams = (updates: Partial<SearchFilters>) => {
    const urlParams = new URLSearchParams(params.toString());
    Object.entries(updates).forEach(([k, v]) => {
      if (v && v !== "all") {
        urlParams.set(k, v);
      } else {
        urlParams.delete(k);
      }
    });

    startTransition(() => {
      router.replace(`?${urlParams.toString()}`, { scroll: false });
    });
  };

  const handleSearch = useCallback((query: string) => {
    pushParams({ search: query.trim() || undefined });
  }, [pushParams]);

  const handleFilterChange = useCallback((filters: Partial<SearchFilters>) => {
    // Debounce filter changes to avoid excessive navigation
    if (filterDebounceRef.current) clearTimeout(filterDebounceRef.current);
    filterDebounceRef.current = setTimeout(() => {
      pushParams(filters);
    }, 300);
  }, [pushParams]);

  return (
    <>
      <FeatureSearch
        onSearch={handleSearch}
        onFilterChange={handleFilterChange}
        isAdmin={isAdmin}
      />

      {topItems && <TopRatedCards items={topItems} isAdmin={isAdmin} />}

      <FeatureTable
        items={initialData}
        isAdmin={isAdmin}
        isLoading={isPending}
        onDelete={onDeleteFeature}
        onUpdate={onUpdateFeature}
      />
    </>
  );
}
```

## 6.2 Form Component with Server Action

The controller (`page.tsx`) imports server actions and passes them as props to the form component. The form component declares typed callback props and never imports actions directly.

```tsx
// app/<role>/<feature>/page.tsx

import { FeatureForm } from "./_components/feature-form";
import { createFeature } from "@/lib/actions/<role>-feature-actions";

export default async function FeaturePage() {
  return <FeatureForm onCreateFeature={createFeature} />;
}
```

```tsx
// app/<role>/<feature>/_components/feature-form.tsx

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { FeatureData } from "@/types/shared-types";

interface FeatureFormProps {
  onCreateFeature: (data: FeatureData) => Promise<void>;
}

export function FeatureForm({ onCreateFeature }: FeatureFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [formData, setFormData] = useState({
    name: "",
    description: "",
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      try {
        await onCreateFeature(formData);
        router.refresh();
      } catch (error) {
        // Handle error
      }
    });
  };

  return (
    <form onSubmit={handleSubmit}>
      <input
        name="name"
        value={formData.name}
        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
        placeholder="Enter name"
      />
      <button type="submit" disabled={isPending}>
        {isPending ? "Creating..." : "Create"}
      </button>
    </form>
  );
}
```

## 6.3 Using Shared Components

Shared components in `components/shared/` are reused across roles and must not be coupled to specific action modules. The controller (`page.tsx`) fetches all data and imports server actions, then passes both as props. The shared component declares typed callback props and calls them directly — it has no knowledge of where the actions live.

```tsx
// app/<role>/<feature>/page.tsx

import { SharedFeatureView } from "@/components/shared/feature/feature-view";
import { createItem, deleteItem, getItemDetails } from "@/lib/actions/<role>-feature-actions";

export default async function FeaturePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  
  // Call internal API route
  const itemsRes = await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/<role>/<feature>?${new URLSearchParams(params)}`, {
    cache: "no-store",
  });
  const items = await itemsRes.json();

  return (
    <SharedFeatureView
      initialData={items.data ?? []}
      onCreateItem={createItem}
      onDeleteItem={deleteItem}
      onFetchDetails={getItemDetails}
    />
  );
}
```

```tsx
// components/shared/feature/feature-view.tsx

"use client";

import type { FeatureItem } from "@/types/shared-types";

interface SharedFeatureViewProps {
  initialData: FeatureItem[];
  onCreateItem: (payload: CreateItemPayload) => Promise<void>;
  onDeleteItem: (id: number) => Promise<void>;
  onFetchDetails: (id: string) => Promise<FeatureItem | null>;
}

export function SharedFeatureView({
  initialData,
  onCreateItem,
  onDeleteItem,
  onFetchDetails,
}: SharedFeatureViewProps) {
  // uses onCreateItem, onDeleteItem, onFetchDetails — no action imports
}
```

For read-only shared components that only need data (no mutations), passing `isAdmin` or similar flags is sufficient:

```tsx
// app/<role>/<feature>/page.tsx

import { DestinationsViewClient } from "@/components/shared/destinations/destinations-view";

export default async function DestinationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  
  // Call internal API route
  const destinationsRes = await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/<role>/destinations?${new URLSearchParams(params)}`, {
    cache: "no-store",
  });
  const destinations = await destinationsRes.json();

  return (
    <DestinationsViewClient
      isAdmin={true}
      destinations={destinations.data ?? []}
      searchParams={params}
    />
  );
}
```

---

# 7. Hydration Strategy

- Server Component (`page.tsx`) sends serialized data to client
- Hydration starts at `"use client"` boundaries
- Client components handle UI state (search, filters, editing)
- Forms invoke Server Actions via callback props passed from the controller (no client fetch needed)
- After mutations: Server Action calls `revalidateTag` + client calls `router.refresh()`

Pattern Used:
- Server-first rendering with client-side enhancement
- Zero client-side data fetching for initial load
- URL params for search/filter state
- `useTransition` for non-blocking UI updates
- Filter debouncing (300ms) to avoid excessive navigation

---

# 8. Auth Guards

## 8.1 Layout-Level Auth Guard

Use an async auth guard in the layout to validate session and role before rendering any page:

```tsx
// app/<role>/layout.tsx

import { Suspense } from "react";
import { redirect } from "next/navigation";
import { SessionWatcher } from "@/components/auth/session-watcher";
import { getSession, ROLES } from "@/lib/auth";

export default function RoleLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleClientLayout>
      <Suspense fallback={null}>
        <RoleAuthGate />
      </Suspense>
      {children}
    </RoleClientLayout>
  );
}

async function RoleAuthGate() {
  const session = await getSession();
  if (!session) redirect("/login?next=/<role>/dashboard");
  if (session.role !== ROLES.<ROLE>) redirect("/unauthorized");
  return <SessionWatcher loginHref="/login" />;
}
```

## 8.2 Server Action Auth Guard

Every Server Action must call an auth guard as the first statement:

```tsx
// lib/middleware/auth.ts

import { NextResponse } from "next/server";
import { getSession, requireSession, ROLES } from "@/lib/auth";

export async function requireAuth(): Promise<void> {
  const session = await requireSession();
  // Add role-specific checks if needed
}

export async function requireAdmin(): Promise<void> {
  const session = await requireSession();
  if (session.role !== ROLES.ADMIN) {
    throw new Error("Forbidden");
  }
}
```

---

# 9. Validation Layer

Use Zod schemas for all user inputs. Define schemas in `lib/validators/`:

```ts
// lib/validators/feature.ts

import { z } from "zod";
import { FEATURE_STATUSES, FEATURE_CATEGORIES } from "@/lib/constants";

export const FeatureSchema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z.string().min(1, "Description is required"),
  status: z.enum([...FEATURE_STATUSES], {
    error: "Invalid status",
  }),
  category: z.enum([...FEATURE_CATEGORIES], {
    error: "Invalid category",
  }),
}).refine(
  (data) => data.name.length <= 100,
  { message: "Name must be 100 characters or less", path: ["name"] }
);
```

Use in Server Actions:

```tsx
import { FeatureSchema } from "@/lib/validators/feature";

export async function createFeature(data: FeatureData) {
  await requireAuth();
  FeatureSchema.parse(data); // Throws if invalid
  // ... rest of implementation
}
```

---

# 10. Caching Strategy

## 10.1 ISR Caching for Read-Heavy Endpoints

Use `next: { revalidate, tags }` for data that changes infrequently:

```ts
// In controller (app/<role>/<feature>/page.tsx)
const data = await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/<role>/<feature>/top-rated?limit=5`, {
  next: { revalidate: 300, tags: ["top-features"] },
});
const result = await data.json();
```

Or in API routes:

```ts
// In API route (app/api/<role>/<feature>/top-rated/route.ts)
const data = await serverApiFetch<{ data?: FeatureData[] }>(
  `/backend-endpoint/top-rated?limit=${limit}`,
  { method: "GET", next: { revalidate: 300, tags: ["top-features"] } }
);

const response = NextResponse.json(data);
response.headers.set("Cache-Control", "public, max-age=30, stale-while-revalidate=120");
return response;
```

## 10.2 Force Cache for External Data

For external APIs that rarely change:

```ts
export async function fetchMunicipalityMap(): Promise<Record<string, string>> {
  const response = await fetch(
    `${MUNICIPALITY_API_BASE}/provinces/${PROVINCE_CODE}/cities-municipalities`,
    { cache: "force-cache" }
  );
  // ...
}
```

## 10.3 No Store for Session-Sensitive Data

Default to `no-store` for data that varies by user or session:

```ts
// In controller (app/<role>/<feature>/page.tsx)
const data = await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/<role>/<feature>/my-features`, {
  cache: "no-store",
});
const result = await data.json();
```

## 10.4 Revalidation

After mutations, revalidate using tags:

```tsx
// In Server Action
export async function updateFeature(id: string, data: FeatureData) {
  await requireAuth();
  await serverApiFetch(`/backend-endpoint/${id}`, { method: "PUT", body: data });
  revalidateTag("feature-data"); // Revalidate cache
}
```

---

# 11. Constants Management

All dropdown options and configuration constants live in `lib/constants.ts`:

```ts
// lib/constants.ts

export const FEATURE_STATUSES = [
  "Active", "Inactive", "Pending",
] as const;

export const FEATURE_CATEGORIES = [
  "Category A", "Category B", "Category C",
] as const;

export const SYSTEM_USER_ROLES = [
  { value: "admin", label: "Admin" },
  { value: "bto_personnel", label: "BTO Personnel" },
  { value: "viewer", label: "Viewer" },
] as const;
```

Import and map to UI components:

```tsx
import { FEATURE_STATUSES } from "@/lib/constants";

{FEATURE_STATUSES.map((status) => (
  <SelectItem key={status} value={status}>
    {status}
  </SelectItem>
))}
```

---

# 12. Error Handling

## 12.1 API Route Error Handling

API routes should handle errors gracefully and return appropriate HTTP status codes:

```ts
// app/api/<role>/<feature>/route.ts
export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const data = await serverApiFetch<{ data: FeatureData[] }>("/backend-endpoint");
    return NextResponse.json(data);
  } catch (error) {
    logServerError("api.<role>.<feature>.list", error, { uid: session.uid });
    return NextResponse.json({ error: "Failed to fetch features." }, { status: 500 });
  }
}
```

## 12.2 Server Action Error Handling

Server Actions should log and re-throw:

```ts
export async function createFeature(data: FeatureData) {
  await requireAuth();
  try {
    await serverApiFetch("/backend-endpoint", { method: "POST", body: data });
    revalidateTag("feature-data");
  } catch (error) {
    logServerError("feature.create", error);
    throw error; // Re-throw for client to handle
  }
}
```

## 12.3 Error Boundaries

Each feature should have its own error boundary:

```tsx
// app/<role>/<feature>/error.tsx

"use client";

import { SegmentError } from "../../_components/segment-error";

export default function FeatureError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <SegmentError error={error} reset={reset} feature="feature_name" />;
}
```

---

# 13. Anti-Patterns to Avoid

- Calling `app/api/**` routes directly from client components — controllers should call API routes
- Importing server actions directly inside any client component (`_components/**` or `components/shared/**`) — pass them as props from the controller instead
- Using `useEffect` + `fetch()` for initial data loading
- Repeating auth checks instead of using `requireAuth()` or `requireAdmin()`
- Hardcoding hex color values in JSX (use Tailwind tokens)
- Using `<img>` instead of `next/image`
- Defining option lists as inline arrays instead of importing from `lib/constants`
- Chaining fetches with sequential `await` instead of using `Promise.all`
- Leaving `console.log` calls in API routes or page client components
- Forgetting to call `revalidateTag` after mutations in Server Actions
- Omitting Zod validation for user inputs in Server Actions
- Using `revalidatePath` instead of `revalidateTag` for cache invalidation
- Calling backend API directly from controllers instead of using internal API routes
- Skipping auth checks in API routes
- Returning raw backend errors to clients without sanitization

---

# 14. Summary

This pattern ensures:

- Strict MVC separation with clear boundaries
- Server-first rendering with minimal client JavaScript
- Clean hydration boundaries at component level
- Role-based access control with proper auth guards
- Type-safe validation with Zod
- Efficient caching with ISR
- Scalable architecture for multi-role applications
- Consistent API layer for all data operations

Controllers = orchestration (call internal API routes, pass data to views)
Models = data layer (Next.js API routes in `app/api/<role>/<feature>/route.ts`)
Views = UI + interaction (client components)
Server Actions = mutations with auth + validation (can call API routes or backend directly)
Validators = input validation with Zod
Middleware = auth guards for different roles

---

This file is designed for direct consumption by AI agents or developers implementing structured Next.js applications with role-based access control.


