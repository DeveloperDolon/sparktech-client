"use client";

import Image from "next/image";
import Link from "next/link";
import forgetPassword from "@/public/forget_password.png";
import { LeftOutlined, MailFilled } from "@ant-design/icons";
import { Button, Input, message } from "antd";
import { Controller, useForm } from "react-hook-form";
import { useForgotPasswordMutation } from "../store/api/auth.api";

interface Props {
  onSent: (email: string, devOtp?: string) => void;
}

const ForgetPassword = ({ onSent }: Props) => {
  const { control, handleSubmit } = useForm<{ email: string }>();
  const [forgotPassword, { isLoading }] = useForgotPasswordMutation();
  const [messageApi, contextHolder] = message.useMessage();

  const onSubmit = async (data: { email: string }) => {
    try {
      const res = await forgotPassword({ email: data.email }).unwrap();
      messageApi.success("Verification code sent!");
      onSent(data.email, res?.data?.devOtp);
    } catch (err: unknown) {
      const errMsg =
        (err as { data?: { message?: string } })?.data?.message ||
        "Failed to send verification code";
      messageApi.error(errMsg);
    }
  };

  return (
    <div className="max-w-5xl mx-auto grid md:grid-cols-2 grid-cols-1 md:gap-10 gap-7 items-center min-h-screen px-4">
      {contextHolder}
      <div>
        <Image
          src={forgetPassword}
          alt="Forget password image"
          className="w-full"
        />
      </div>

      <div className="md:px-0 px-2">
        <div className="flex items-center gap-2">
          <Link
            href="/login"
            className="md:text-2xl text-xl font-semibold px-2 cursor-pointer text-gray-700"
          >
            <LeftOutlined />
          </Link>
          <h1 className="md:text-2xl sm:text-xl text-lg font-semibold">
            Forgot Password
          </h1>
        </div>
        <p className="md:text-base text-sm md:mt-3 mt-2 text-gray-600">
          Enter the email address associated with your account. We&apos;ll send
          you a verification code.
        </p>

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="md:mt-8 mt-6 md:space-y-6 space-y-4"
        >
          <div>
            <label
              className="md:text-base text-sm font-semibold pb-2 inline-block"
              htmlFor="email"
            >
              Email
            </label>
            <Controller
              name="email"
              control={control}
              rules={{ required: true }}
              render={({ field }) => (
                <Input
                  id="email"
                  type="email"
                  required
                  size="large"
                  placeholder="Enter email"
                  {...field}
                  prefix={<MailFilled style={{ color: "#6D42D8" }} />}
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
            Get OTP
          </Button>
        </form>
      </div>
    </div>
  );
};

export default ForgetPassword;
