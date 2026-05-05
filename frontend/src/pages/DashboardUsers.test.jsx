import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import DashboardUsers from "./DashboardUsers";

const mockGet = vi.fn();

vi.mock("axios", () => ({
  default: {
    defaults: {},
    get: (...args) => mockGet(...args),
  },
}));

vi.mock("../context/AuthContext", () => ({
  useAuth: () => ({
    user: { id: "admin-1", role: "ADMIN" },
  }),
}));

describe("DashboardUsers", () => {
  beforeEach(() => {
    mockGet.mockReset();
  });

  it(
    "renders users page without inline accessibility button",
    async () => {
    mockGet.mockResolvedValueOnce({
      data: [
        {
          _id: "u1",
          firstname: "John",
          lastname: "Doe",
          email: "john@example.com",
          role: "USER",
          active: true,
        },
      ],
    });

    render(
      <MemoryRouter>
        <DashboardUsers />
      </MemoryRouter>,
    );

      expect(
        screen.getByRole("heading", { name: "Users" }),
      ).toBeInTheDocument();

      expect(screen.queryByTitle(/taille du texte/i)).not.toBeInTheDocument();
      expect(await screen.findByText("john@example.com")).toBeInTheDocument();
    },
    15000,
  );
});
