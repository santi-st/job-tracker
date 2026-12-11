import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AppProviders } from "./AppProviders";
import { BackLink } from "./BackLink";
import { CardGrid } from "./CardGrid";
import { CardLink } from "./CardLink";
import { PageContainer, TopBar } from "./PageContainer";
import { Panel } from "./Panel";
import { Text } from "./Text";
import { TwoColumns } from "./TwoColumns";

describe("CardLink", () => {
  it("makes the whole card one link, with its content inside", () => {
    render(
      <CardLink href="/applications/7">
        <span>Acme Data</span>
      </CardLink>,
    );

    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "/applications/7");
    expect(within(link).getByText("Acme Data")).toBeInTheDocument();
  });
});

describe("CardGrid", () => {
  it("can be a list, so screen readers say how many items it has", () => {
    render(
      <CardGrid component="ul">
        <li>One</li>
        <li>Two</li>
      </CardGrid>,
    );

    expect(within(screen.getByRole("list")).getAllByRole("listitem")).toHaveLength(2);
  });

  it("passes accessibility attributes through", () => {
    render(<CardGrid role="status" aria-label="Loading" />);

    expect(screen.getByRole("status")).toHaveAccessibleName("Loading");
  });
});

describe("Text", () => {
  it("renders a title as the page's heading", () => {
    render(<Text variant="title">Job Applications</Text>);

    expect(screen.getByRole("heading", { level: 1, name: "Job Applications" })).toBeInTheDocument();
  });

  it("is a paragraph by default, or the element it's told to be", () => {
    render(
      <>
        <Text>Acme Data</Text>
        <Text component="span">Globex</Text>
      </>,
    );

    expect(screen.getByText("Acme Data").tagName).toBe("P");
    expect(screen.getByText("Globex").tagName).toBe("SPAN");
  });

  it("uses the design's muted color when muted", () => {
    render(
      <AppProviders>
        <Text muted>Acme Data</Text>
      </AppProviders>,
    );

    expect(getComputedStyle(screen.getByText("Acme Data")).color).toBe("rgb(82, 96, 112)");
  });
});

describe("PageContainer and TopBar", () => {
  it("frame the page: a main region with a header carrying the brand and its actions", () => {
    render(
      <PageContainer>
        <TopBar brand="Job Tracker">
          <button type="button">Sign out</button>
        </TopBar>
      </PageContainer>,
    );

    const main = screen.getByRole("main");
    const header = within(main).getByText("Job Tracker").closest("header")!;
    expect(within(header).getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });
});

describe("BackLink", () => {
  it("is named by where it goes: the arrow is decoration, not read aloud", () => {
    render(<BackLink href="/applications">Job Applications</BackLink>);

    expect(screen.getByRole("link", { name: "Job Applications" })).toHaveAttribute(
      "href",
      "/applications",
    );
  });
});

describe("Panel", () => {
  it("can be a named region, so its heading introduces it", () => {
    render(
      <Panel component="section" aria-labelledby="summary-title">
        <h2 id="summary-title">Summary</h2>
      </Panel>,
    );

    expect(screen.getByRole("region", { name: "Summary" })).toBeInTheDocument();
  });
});

describe("TwoColumns", () => {
  it("keeps the reading order: first, then second", () => {
    render(<TwoColumns first={<p>Summary</p>} second={<p>Interviews</p>} />);

    const texts = screen.getAllByText(/Summary|Interviews/).map((node) => node.textContent);
    expect(texts).toEqual(["Summary", "Interviews"]);
  });
});
