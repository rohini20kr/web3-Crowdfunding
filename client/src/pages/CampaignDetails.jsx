import React, { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { utils } from 'ethers'

import { useStateContext } from '../context'
import { daysLeft } from '../utils'

const CampaignDetails = () => {
  const { state } = useLocation();
  const navigate = useNavigate();
  const { contract, address, donate, getDonators } = useStateContext();

  const [isLoading, setIsLoading] = useState(false);
  const [amount, setAmount] = useState('');
  const [donators, setDonators] = useState([]);

  const campaign = state;

  useEffect(() => {
    if (!campaign) {
      // if no state passed, go back to home
      navigate('/', { replace: true });
      return;
    }

    // Initialize campaign details
    setCampaignDetails(campaign);

    // Initial fetch
    fetchDonators();

    // Set up an interval with a longer delay (10 seconds) to reduce refreshes
    const interval = setInterval(fetchDonators, 10000);

    // Cleanup interval on unmount
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaign?.pId, contract]);

  const [campaignDetails, setCampaignDetails] = useState(campaign);

  const fetchDonators = async () => {
    try {
      if (!campaign || !contract) return;
      
      setIsLoading(true);
      console.log('Fetching donators for campaign:', campaign.pId);
      
      const donatorInfo = await getDonators(campaign.pId);
      console.log('Received donator info:', donatorInfo);
      
      if (donatorInfo.donators && donatorInfo.donations) {
        const parsed = donatorInfo.donators.map((addr, i) => ({
          donor: addr,
          donation: donatorInfo.donations[i] || '0',
        }));
        console.log('Parsed donator info:', parsed);

        setDonators(parsed);
        
        // Update campaign details with new amount
        if (donatorInfo.amountCollected) {
          setCampaignDetails(prev => ({
            ...prev,
            amountCollected: donatorInfo.amountCollected
          }));
        }
      }
    } catch (error) {
      console.error('Failed to fetch donators:', error);
      // Keep existing state on error
    } finally {
      setIsLoading(false);
    }
  };

  const handleDonate = async () => {
    if (!amount || Number(amount) <= 0) return;

    try {
      setIsLoading(true);
      
      // Store current state before donation
      const previousDonators = [...donators];
      const previousAmount = campaignDetails.amountCollected;

      // Update UI optimistically
      const newDonation = {
        donor: address,
        donation: amount
      };
      setDonators(prev => [...prev, newDonation]);
      
      // Update campaign amount collected optimistically
      const newAmount = (Number(previousAmount) + Number(amount)).toString();
      setCampaignDetails(prev => ({
        ...prev,
        amountCollected: newAmount
      }));

      // Perform the donation
      await donate(campaign.pId, amount);
      
      // Wait for blockchain update
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      // Fetch latest state
      await fetchDonators();
      setAmount('');
      
      // Show success message
      alert('Thank you for your donation!');
    } catch (error) {
      console.error('Donate failed:', error);
      alert('Donation failed. Please try again.');
      
      // Revert to previous state on error
      setDonators(prev => [...prev]);
      setCampaignDetails(prev => ({
        ...prev,
        amountCollected: prev.amountCollected
      }));
    } finally {
      setIsLoading(false);
    }
  };

  if (!campaign) return null;

  // `campaign.deadline` comes from the contract in seconds — convert to ms for JS Date utilities
  const remainingDays = daysLeft(Number(campaign.deadline) * 1000);

  return (
    <div className="p-4 max-w-4xl mx-auto">
      <button className="mb-4 text-sm text-green-400" onClick={() => navigate(-1)}>← Back</button>

      <div className="flex flex-col md:flex-row gap-6 bg-[#1b1b1f] p-6 rounded-lg">
        <img src={campaign.image} alt="campaign" className="w-full md:w-1/2 h-64 object-cover rounded" />

        <div className="flex-1 text-white">
          <h2 className="text-2xl font-semibold mb-2">{campaign.title}</h2>
          <p className="text-sm text-gray-300 mb-4">{campaign.description}</p>

          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <p className="text-xs text-gray-400">Owner</p>
              <p className="text-sm truncate">{campaign.owner}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400">Days Left</p>
              <p className="text-sm">{remainingDays}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400">Amount Collected</p>
              <p className="text-sm">{campaignDetails.amountCollected} ETH</p>
            </div>
            <div>
              <p className="text-xs text-gray-400">Target</p>
              <p className="text-sm">{campaignDetails.target} ETH</p>
            </div>
          </div>

          <div className="mb-4">
            <h3 className="text-lg font-medium mb-2">Donate to this campaign</h3>
            <div className="flex gap-2">
              <input
                type="number"
                placeholder="Amount (ETH)"
                className="p-2 rounded bg-[#111215] text-white flex-1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                min="0"
                step="0.01"
              />
              <button
                className="bg-green-500 text-white px-4 rounded disabled:opacity-50"
                onClick={handleDonate}
                disabled={isLoading || !address}
              >
                {isLoading ? 'Processing...' : address ? 'Donate' : 'Connect wallet'}
              </button>
            </div>
          </div>

          <div>
            <h3 className="text-lg font-medium mb-2">Donators</h3>
            {isLoading ? (
              <p className="text-sm text-gray-400">Loading donators...</p>
            ) : donators && donators.length > 0 ? (
              <ul className="space-y-2">
                {donators.map((d, i) => (
                  <li key={`${d.donor}-${i}`} className="text-sm text-gray-200">
                    <span className="text-gray-400">{i + 1}.</span>{' '}
                    <span className="font-mono">{d.donor.slice(0, 6)}...{d.donor.slice(-4)}</span>
                    {' '}— {Number(d.donation).toFixed(4)} ETH
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-gray-400">No donators yet. Be the first!</p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default CampaignDetails