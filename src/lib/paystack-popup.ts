type PaystackPopupInstance = {
  resumeTransaction(accessCode: string): void;
};

declare global {
  interface Window {
    PaystackPop?: new () => PaystackPopupInstance;
  }
}

let loader: Promise<void> | null = null;

export async function openPaystackPopup(accessCode: string) {
  if (!window.PaystackPop) {
    loader ??= new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://js.paystack.co/v2/inline.js";
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        loader = null;
        reject(new Error("Secure checkout could not load. Check your connection and try again."));
      };
      document.head.append(script);
    });
    await loader;
  }

  if (!window.PaystackPop) {
    loader = null;
    throw new Error("Secure checkout could not load. Check your connection and try again.");
  }

  new window.PaystackPop().resumeTransaction(accessCode);
}
