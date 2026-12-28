import { act, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import DataTable from "@/components/general/DataTable";
import { LanguageContext } from "@/context/general/LanguageContext";

describe("DataTable", () => {
  it("renders header and body in separate tables outside the body scroll region", async () => {
    render(
      <LanguageContext.Provider
        value={{
          language: "en",
          dir: "ltr",
          setLanguage: () => {},
          toggleLanguage: () => {},
          isHydrated: true,
        }}
      >
        <DataTable
          columns={[
            { key: "name", title: "Name" },
            { key: "age", title: "Age", align: "center" },
          ]}
          data={[{ name: "A", age: "1" }]}
          keyExtractor={(item) => item.name}
        />
      </LanguageContext.Provider>,
    );

    const tables = screen.getAllByRole("table");
    expect(tables).toHaveLength(2);
    expect(tables[0].querySelector("thead")).not.toBeNull();
    expect(tables[0].querySelector("tbody")).toBeNull();
    expect(tables[1].querySelector("thead")).toBeNull();
    expect(tables[1].querySelector("tbody")).not.toBeNull();
    await act(async () => {});
    expect(tables[0].style.visibility).not.toBe("hidden");
    expect(tables[1].style.visibility).not.toBe("hidden");
  });

  it("shows the table after data arrives following an empty state", async () => {
    const columns = [{ key: "name", title: "Name" }];
    const element = (data: Array<{ name: string }>) => (
      <LanguageContext.Provider
        value={{
          language: "en",
          dir: "ltr",
          setLanguage: () => {},
          toggleLanguage: () => {},
          isHydrated: true,
        }}
      >
        <DataTable
          columns={columns}
          data={data}
          keyExtractor={(item) => item.name}
        />
      </LanguageContext.Provider>
    );

    const view = render(element([]));
    view.rerender(element([{ name: "A" }]));
    const tables = screen.getAllByRole("table");
    expect(tables).toHaveLength(2);
    expect(tables[0].style.visibility).not.toBe("hidden");
    expect(tables[1].style.visibility).not.toBe("hidden");
  });
});
