"use client";

import { useActionState, useState } from "react";
import { Loader2 } from "lucide-react";
import { signIn, signUp, type AuthState } from "./actions";

const initialState: AuthState = { error: null };

export default function LoginPage() {
  const [mode, setMode] = useState<"signIn" | "signUp">("signIn");
  const [signInState, signInAction, signInPending] = useActionState(
    signIn,
    initialState,
  );
  const [signUpState, signUpAction, signUpPending] = useActionState(
    signUp,
    initialState,
  );

  const isSignUp = mode === "signUp";
  const action = isSignUp ? signUpAction : signInAction;
  const state = isSignUp ? signUpState : signInState;
  const pending = isSignUp ? signUpPending : signInPending;

  return (
    <div className="momentum-app">
      <div className="m-auth-wrap">
        <div className="m-auth-card">
          <div className="m-auth-head">
            <h1 className="m-title">
              momentum<span>.</span>
            </h1>
            <p className="m-sub" style={{ marginTop: 8 }}>
              {isSignUp ? "Create an account" : "Sign in to continue"}
            </p>
          </div>

          <form action={action}>
            <div className="m-field">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
              />
            </div>

            <div className="m-field">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                name="password"
                type="password"
                required
                minLength={6}
                autoComplete={isSignUp ? "new-password" : "current-password"}
              />
            </div>

            <button className="m-submit" type="submit" disabled={pending}>
              {pending ? (
                <>
                  <Loader2 className="spin" size={16} /> Please wait…
                </>
              ) : isSignUp ? (
                "Sign up"
              ) : (
                "Sign in"
              )}
            </button>

            {state.error && (
              <p className="m-error-text" role="alert">
                {state.error}
              </p>
            )}

            {!state.error && isSignUp && signUpState !== initialState && (
              <p className="m-status-text" role="status">
                Check your email to confirm your account.
              </p>
            )}
          </form>

          <button
            type="button"
            className="m-link-btn"
            onClick={() => setMode(isSignUp ? "signIn" : "signUp")}
          >
            {isSignUp
              ? "Already have an account? Sign in"
              : "New here? Create an account"}
          </button>
        </div>
      </div>
    </div>
  );
}
