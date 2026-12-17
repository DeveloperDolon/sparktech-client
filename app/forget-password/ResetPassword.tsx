"use client";

import resetPasswordImage from "@/public/reset_password.png";
import Image from "next/image";
import { LeftOutlined, LockFilled } from "@ant-design/icons";
import { Button, Input, message } from "antd";
import { Controller, useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import { useResetPasswordMutation } from "../store/api/auth.api";

interface Props {
  email: string;
  resetToken: string;
  onBack: () => void;
}

const ResetPassword = ({ email, resetToken, onBack }: Props) => {
  const { control, handleSubmit } = useForm<{
    newPassword: string;
    confirmPassword: string;
  }>();
  const [resetPassword, { isLoading }] = useResetPasswordMutation();
  const [messageApi, contextHolder] = message.useMessage();
  const router = useRouter();

  const onSubmit = async (data: {
    newPassword: string;
    confirmPassword: string;
  }) => {
    if (data.newPassword !== data.confirmPassword) {
      messageApi.error("Passwords do not match");
      return;
    }

    try {
      await resetPassword({
        email,
        resetToken,
        newPassword: data.newPassword,
      }).unwrap();
      messageApi.success("Password reset successfully! Redirecting to login...");
      router.push("/login");
    } catch (err: unknown) {
      const errMsg =
        (err as { data?: { message?: string } })?.data?.message ||
        "Failed to reset password";
      messageApi.error(errMsg);
    }
  };

  return (
    <div className="max-w-5xl mx-auto grid md:grid-cols-2 grid-cols-1 md:gap-10 gap-7 items-center min-h-screen px-4">
      {contextHolder}
      <div>
        <Image
          src={resetPasswordImage}
          alt="Reset password image"
          className="w-full"
        />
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
            Update Password
          </h1>
        </div>
        <p className="md:text-base text-sm md:mt-3 mt-2 text-gray-600">
          Choose a strong new password for <strong>{email}</strong>.
        </p>

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="md:mt-8 mt-6 md:space-y-6 space-y-4"
        >
          <div>
            <label
              className="md:text-base text-sm font-semibold pb-2 inline-block"
              htmlFor="newPassword"
            >
              New Password
            </label>
            <Controller
              name="newPassword"
              control={control}
              rules={{ required: true, minLength: 6 }}
              render={({ field }) => (
                <Input.Password
                  id="newPassword"
                  size="large"
                  required
                  minLength={6}
                  {...field}
                  placeholder="Enter new password"
                  prefix={<LockFilled style={{ color: "#6D42D8" }} />}
                />
              )}
            />
          </div>

          <div>
            <label
              className="md:text-base text-sm font-semibold pb-2 inline-block"
              htmlFor="confirmPassword"
            >
              Confirm Password
            </label>
            <Controller
              name="confirmPassword"
              control={control}
              rules={{ required: true, minLength: 6 }}
              render={({ field }) => (
                <Input.Password
                  id="confirmPassword"
                  size="large"
                  required
                  minLength={6}
                  {...field}
                  placeholder="Confirm new password"
                  prefix={<LockFilled style={{ color: "#6D42D8" }} />}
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
            Reset Password
          </Button>
        </form>
      </div>
    </div>
  );
};

export default ResetPassword;
