import { useState } from "react";
import { motion } from "framer-motion";
import { Eye, EyeOff, Pencil } from "lucide-react";
import Logo from "../icons/Logo";
import googleIcon from '../../assets/images/google.png'

export default function Login() {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-50 text-gray-700 font-medium">
      <motion.div
        initial={{ opacity: 0, y: 0 }}
        animate={{ opacity: 1, y: 20 }}
        className="w-full max-w-sm bg-white p-8 mb-10 shadow-lg rounded-2xl"
      >
        <div className="flex items-center justify-center"><Logo /></div>

        <form className="space-y-2 mt-4">
          <div>
            <label className="text-sm">Email</label>
            <input
              type="email"
              className="w-full mt-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
              placeholder="Enter your email"
              required
            />
          </div>

          <div>
            <label className="text-sm">Password</label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                className="w-full mt-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                placeholder="Enter your password"
                required
              />

              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-3.5 cursor-pointer"
              >
                {showPassword ? <EyeOff className="text-gray-600" size={20} /> : <Eye className="text-gray-600" size={20} />}
              </button>
            </div>
          </div>

          <div className="my-1">
            <a href="/forgot-password" className="text-indigo-500 hover:text-indigo-600 text-sm">Forgot password?</a>
          </div>

          <button
            type="submit"
            className="w-full flex items-center justify-center gap-2 mt-6 bg-indigo-500 text-white py-2 rounded-lg hover:bg-indigo-600 transition cursor-pointer"
          >
            <Pencil className='size-4 text-white' />
            Sign-in
          </button>
        </form>
        <div className="relative flex items-center justify-center my-8">
          <div className="h-px border-b border-gray-300 w-[50%]" />
          <span className="absolute -top-[19px] bg-white p-1.5">or</span>
        </div>
        <button
          type="button"
          className="w-full flex justify-center mb-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition cursor-pointer"
        >
          <div className="flex space-x-2">
            <img alt="google-icon" src={googleIcon} height={22} width={25} />
            <span>Continue with Google</span>
          </div>
        </button>

        <div className="my-1 text-center mt-6">
          <p className="text-sm">Don't have an account?
            <a href="/forgot-password" className="pl-1 text-indigo-500 hover:text-indigo-600">
              Sign-up
            </a>
          </p>
        </div>
      </motion.div>
    </div>
  );
}
