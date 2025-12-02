import React from 'react';
import { useLocation } from 'react-router-dom';
import Logo from './icons/Logo';
import {
  ChevronDown,
  Settings,
} from 'lucide-react';
import AiAssistant from './icons/Sparkle';

const Layout = ({ children }: {children: React.ReactNode}) => {
  const { pathname } = useLocation();

  return (
    <div className='flex text-gray-700 font-medium'>
      <div className='relative container mx-auto xl:px-8'>
        <div
          className='container mx-auto fixed top-0 z-10 w-full flex items-center justify-between py-2 px-4'
          style={{
            background: 'rgba(255, 255, 255, 0.6)', 
            backdropFilter: 'blur(5px)'
          }}
        >
          {/* <button className='h-9 w-9 flex items-center justify-center border border-gray-300 hover:border-gray-400 rounded-full bg-white cursor-pointer'>
            <Menu className='size-4' />
          </button> */}
          <div className='flex items-center gap-x-8'>
            <Logo className='w-[140px]' />
            <div className=''>
              <ul className='flex items-center gap-x-1'>
                {/* <li className='my-1 flex flex-col justify-center'>
                  <a
                    href='/dashboard/'
                    className={`flex items-center gap-2 py-1.5 px-3 text-[13px] rounded-lg font-medium ${['/dashboard', '/dashboard/'].includes(pathname) ? 'bg-gray-100' : 'hover:bg-gray-100'}`}
                  >
                    Chats
                  </a>
                </li> */}
                <li className='my-1'>
                  <a
                    href='/dashboard/projects'
                    className={`flex items-center gap-2 py-1.5 px-3 text-[13px] rounded-lg font-medium ${pathname?.includes('projects') ? 'bg-gray-100' : 'hover:bg-gray-100'}`}
                  >
                    Projects
                    <ChevronDown className='size-4' />
                  </a>
                </li>
                <li className='my-1'>
                  <a
                    href='/dashboard/organizations'
                    className={`flex items-center gap-2 py-1.5 px-3 text-[13px] rounded-lg font-medium ${pathname?.includes('organization') ? 'bg-gray-100' : 'hover:bg-gray-100'}`}
                  >
                    Organizations
                    <ChevronDown className='size-4' />
                  </a>
                </li>
                <li className='my-1'>
                  <a
                    href='/dashboard/organizations'
                    className={`flex items-center gap-2 py-1.5 px-3 text-[13px] rounded-lg font-medium ${pathname?.includes('chats') ? 'bg-gray-100' : 'hover:bg-gray-100'}`}
                  >
                    Chat with UNI
                  </a>
                </li>
              </ul>
            </div>
          </div>
          <div className='flex items-center gap-x-6'>
            <div className='flex items-center gap-x-2'>
              <button className='h-9 w-9 flex items-center justify-center border border-gray-300 hover:border-indigo-500 rounded-full bg-white hover:text-indigo-500 cursor-pointer'>
                <AiAssistant className='size-[18px]' />
              </button>
              <button className='h-9 w-9 flex items-center justify-center border border-gray-300 hover:border-gray-400 rounded-full bg-white cursor-pointer'>
                <Settings className='size-4' />
              </button>
            </div>
            <div className='flex items-center gap-2'>
              <div className='h-9 w-9 bg-gray-300 rounded-full' />
              <div>
                <p className='text-[13px]'>Nobegin Masob</p>
                <p className='text-[10px]'>nobeginmasob@gmail.com</p>
              </div>
            </div>
          </div>
        </div>
        <div className='p-4 mt-22'>
          {children}
        </div>
      </div>
    </div>
  )
}

export default Layout
