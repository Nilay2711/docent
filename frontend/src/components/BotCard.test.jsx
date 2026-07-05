import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import BotCard from "./BotCard";

function renderCard(bot) {
  return render(
    <MemoryRouter>
      <BotCard bot={bot} />
    </MemoryRouter>
  );
}

describe("BotCard", () => {
  it("shows Shared when the bot is public", () => {
    renderCard({ bot_id: "b1", name: "HR Bot", is_public: true });
    expect(screen.getByText("Shared")).toBeInTheDocument();
    expect(screen.getByText("HR Bot")).toBeInTheDocument();
  });

  it("shows Private when the bot is not public", () => {
    renderCard({ bot_id: "b2", name: "Legal Bot", is_public: false });
    expect(screen.getByText("Private")).toBeInTheDocument();
  });

  it("shows Ready when ready is not false", () => {
    renderCard({ bot_id: "b3", name: "Bot", is_public: false, ready: true });
    expect(screen.getByText("Ready")).toBeInTheDocument();
  });

  it("shows Not Ready when ready is false", () => {
    renderCard({ bot_id: "b4", name: "Bot", is_public: false, ready: false });
    expect(screen.getByText("Not Ready")).toBeInTheDocument();
  });
});
