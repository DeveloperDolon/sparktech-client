"use client";

import { useState } from "react";
import ForgetPassword from "./ForgetPassword";
import OtpVerify from "./OtpVerify";
import ResetPassword from "./ResetPassword";

const ForgetPasswordPage = () => {
  const [step, setStep] = useState<"email" | "otp" | "reset">("email");
  const [email, setEmail] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [devOtpHint, setDevOtpHint] = useState<string | undefined>(undefined);

  return (
    <div>
      {step === "email" && (
        <ForgetPassword
          onSent={(submittedEmail, devOtp) => {
            setEmail(submittedEmail);
            setDevOtpHint(devOtp);
            setStep("otp");
          }}
        />
      )}
      {step === "otp" && (
        <OtpVerify
          email={email}
          devOtpHint={devOtpHint}
          onBack={() => setStep("email")}
          onResent={(devOtp) => setDevOtpHint(devOtp)}
          onVerified={(token) => {
            setResetToken(token);
            setStep("reset");
          }}
        />
      )}
      {step === "reset" && (
        <ResetPassword
          email={email}
          resetToken={resetToken}
          onBack={() => setStep("otp")}
        />
      )}
    </div>
  );
};

export default ForgetPasswordPage;
