import { Suspense } from "react";

import { PageContainer, TopBar } from "@/components/PageContainer";
import { Text } from "@/components/Text";
import { UserMenu } from "@/features/auth/UserMenu";

// Shared by the list and (soon) the detail. Layouts don't re-render on navigation, so no
// auth decision lives here: every data call checks the session itself (features/auth).
// UserMenu reads the session cookie, so it streams in behind <Suspense> (with Cache
// Components, reading cookies outside a Suspense boundary is a build error).
export default function ApplicationsLayout({ children }: LayoutProps<"/applications">) {
  return (
    <PageContainer>
      <TopBar brand="Job Tracker">
        <Suspense
          fallback={
            <Text component="span" muted>
              Loading…
            </Text>
          }
        >
          <UserMenu />
        </Suspense>
      </TopBar>
      {children}
    </PageContainer>
  );
}
