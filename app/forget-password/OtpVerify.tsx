"use client";

import verifyImage from "@/public/verify.png";
import Image from "next/image";
import { LeftOutlined } from "@ant-design/icons";
import { Alert, Button, Input, message } from "antd";
import { Controller, useForm } from "react-hook-form";
import {
  useForgotPasswordMutation,
  useVerifyOtpMutation,
} from "../store/api/auth.api";

interface Props {
  email: string;
  devOtpHint?: string;
  onBack: () => void;
  onResent: (devOtp?: string) => void;
  onVerified: (resetToken: string) => void;
}

const OtpVerify = ({
  email,
  devOtpHint,
  onBack,
  onResent,
  onVerified,
}: Props) => {
  const { control, handleSubmit } = useForm<{ otp: string }>();
  const [verifyOtp, { isLoading }] = useVerifyOtpMutation();
  const [forgotPassword, { isLoading: resending }] =
    useForgotPasswordMutation();
  const [messageApi, contextHolder] = message.useMessage();

  const onSubmit = async (data: { otp: string }) => {
    try {
      const res = await verifyOtp({ email, otp: data.otp }).unwrap();
      messageApi.success("OTP verified!");
      onVerified(res?.data?.resetToken);
    } catch (err: unknown) {
      const errMsg =
        (err as { data?: { message?: string } })?.data?.message ||
        "Invalid or expired OTP";
      messageApi.error(errMsg);
    }
  };

  const handleResend = async () => {
    try {
      const res = await forgotPassword({ email }).unwrap();
      messageApi.success("New verification code sent!");
      onResent(res?.data?.devOtp);
    } catch {
      messageApi.error("Failed to resend OTP");
    }
  };

  return (
    <div className="max-w-5xl mx-auto grid md:grid-cols-2 grid-cols-1 md:gap-10 gap-7 items-center min-h-screen px-4">
      {contextHolder}
      <div>
        <Image src={verifyImage} alt="Verify OTP image" className="w-full" />
      </div>

      <div className="md:px-0 px-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="md:text-2xl text-xl font-semibold px-2 cursor-pointer"
          >
            <LeftOutlined />
          </button>
          <h1 className="md:text-2xl sm:text-xl text-lg font-semibold">
            Verify Code
          </h1>
        </div>
        <p className="md:text-base text-sm md:mt-3 mt-2 text-gray-600">
          Enter the 6-digit verification code sent to <strong>{email}</strong>.
        </p>

        {devOtpHint && (
          <Alert
            className="mt-4"
            type="info"
            showIcon
            message={`Development OTP: ${devOtpHint}`}
          />
        )}

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="md:mt-8 mt-6 md:space-y-6 space-y-4"
        >
          <div>
            <Controller
              name="otp"
              control={control}
              rules={{ required: true }}
              render={({ field }) => (
                <Input.OTP
                  length={6}
                  size="large"
                  formatter={(str) => str.toUpperCase()}
                  {...field}
                />
              )}
            />
          </div>

          <Button
            htmlType="submit"
            loading={isLoading}
            variant="filled"
            size="large"
            style={{
              background: "#6D42D8",
              color: "white",
              fontWeight: "bold",
              borderRadius: "100px",
            }}
            className="w-full"
          >
            Verify
          </Button>

          <div className="flex justify-between items-center">
            <p className="md:text-base text-sm text-gray-500">
              Didn&apos;t receive code?
            </p>
            <Button type="link" loading={resending} onClick={handleResend}>
              Resend
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default OtpVerify;
