import React from 'react';
import { loader } from '../assets';

const Loader = ({ message = 'Loading...' }) => {
  return (
    <div className="flex flex-col items-center justify-center">
      <img src={loader} alt="loader" className="w-[100px] h-[100px] object-contain" />
      <p className="mt-2 text-sm text-gray-300">{message}</p>
    </div>
  );
};

export default Loader;
