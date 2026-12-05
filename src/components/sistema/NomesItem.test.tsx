import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { NomesEditor } from "./NomesItem";

function Harness({ inicial = [] as string[] }) {
  const [nomes, setNomes] = useState(inicial);
  return <><NomesEditor nomes={nomes} onChange={setNomes} /><output data-testid="json">{JSON.stringify(nomes)}</output></>;
}
const lidos = () => JSON.parse(screen.getByTestId("json").textContent || "[]");
const caixa = () => screen.getByPlaceholderText(/Cole aqui os nomes/);

describe("NomesEditor", () => {
  it("colar uma lista vira um nome por linha, somando aos que já existem", () => {
    render(<Harness inicial={["ANA"]} />);
    fireEvent.paste(caixa(), { clipboardData: { getData: () => "MARCELO\nGUSTAVO\n\nA.THIAGO" } });
    expect(lidos()).toEqual(["ANA", "MARCELO", "GUSTAVO", "A.THIAGO"]);
    expect(screen.getByText("Nomes (4)")).toBeTruthy();
  });
  it("Enter adiciona o nome digitado; X remove", () => {
    render(<Harness />);
    fireEvent.change(caixa(), { target: { value: "JOICE" } });
    fireEvent.keyDown(caixa(), { key: "Enter" });
    expect(lidos()).toEqual(["JOICE"]);
    fireEvent.click(screen.getByLabelText("Remover JOICE"));
    expect(lidos()).toEqual([]);
  });
  it("Limpar pede confirmação", () => {
    const conf = vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<Harness inicial={["A", "B"]} />);
    fireEvent.click(screen.getByText("Limpar"));
    expect(conf).toHaveBeenCalled();
    expect(lidos()).toEqual([]);
  });
});
