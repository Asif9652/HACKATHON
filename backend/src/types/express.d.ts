declare global {
  namespace Express {
    interface Locals {
      userId: string;
      accessToken: string;
      userEmail?: string;
    }
  }
}

export {};
