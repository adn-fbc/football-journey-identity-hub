import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { routeTree } from "@/routeTree.gen";
import { listPlayerIdentityDocuments } from "@/data/repository";

const toastSpy = vi.spyOn(await import("sonner").then((module) => module.toast), "success");

async function renderParentDocumentsRoute() {
  window.localStorage.setItem("fid.activeRole", "parent");
  const router = createRouter({
    routeTree,
    context: { queryClient: new QueryClient() },
    history: createMemoryHistory({ initialEntries: ["/children/p-123?view=documents"] }),
  });
  await router.load();
  return render(<RouterProvider router={router} />);
}

describe("child identity documents tab", () => {
  beforeEach(() => {
    window.localStorage.setItem("fid.activeRole", "parent");
    toastSpy.mockClear();
  });

  it("renders the Documents tab for the parent workspace", async () => {
    await renderParentDocumentsRoute();

    expect(await screen.findByRole("tab", { name: "Documents" })).toBeInTheDocument();
    expect(screen.getAllByText("Akta Kelahiran").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Terverifikasi").length).toBeGreaterThan(0);
  });

  it("records a new family card and shows pending status with a success toast", async () => {
    await renderParentDocumentsRoute();

    await screen.findByRole("tab", { name: "Documents" });
    fireEvent.change(screen.getByLabelText("Jenis dokumen"), {
      target: { value: "family_card" },
    });
    fireEvent.change(screen.getByLabelText("Pilih berkas dokumen identitas"), {
      target: {
        files: [new File(["mock metadata"], "kk-rizky.pdf", { type: "application/pdf" })],
      },
    });
    fireEvent.click(screen.getByRole("button", { name: "Kirim untuk verifikasi" }));

    await waitFor(() => {
      expect(listPlayerIdentityDocuments("p-123")).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            kind: "family_card",
            fileName: "kk-rizky.pdf",
            status: "pending",
          }),
        ]),
      );
    });
    expect((await screen.findAllByText("Menunggu Verifikasi")).length).toBeGreaterThan(0);
    expect(toastSpy).toHaveBeenCalledWith(
      "Kartu Keluarga (KK) dicatat dalam mode mock",
      expect.objectContaining({
        description: "Metadata tersimpan sementara; berkas fisik belum diunggah.",
      }),
    );
  });
});
