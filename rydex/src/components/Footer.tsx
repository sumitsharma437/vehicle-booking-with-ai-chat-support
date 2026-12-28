'use client'
import { motion } from "motion/react"
import { Facebook, Instagram, Linkedin, Twitter } from 'lucide-react'

const instagramHandle = 'sumit_sharma823'
const socialLinks = [
  { label: 'Facebook', href: '#', content: <Facebook size={18} /> },
  {
    label: `Instagram @${instagramHandle}`,
    href: `https://www.instagram.com/${instagramHandle}/`,
    content: <Instagram size={18} />,
  },
  { label: 'Twitter', href: '#', content: <Twitter size={18} /> },
  { label: 'LinkedIn', href: '#', content: <Linkedin size={18} /> },
]

function Footer() {
  return (
    <div className='w-full bg-black text-white in-[.chennai-backdrop]:border-t in-[.chennai-backdrop]:border-home-line in-[.chennai-backdrop]:bg-home-header/65'>
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        viewport={{ once: true }}
        className="max-w-7xl mx-auto px-6 py-16"
      >
        <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-12'>
          <div>
            <h2 className='text-2xl font-bold tracking-wide'>MOVEXA</h2>
            <p className='mt-4 text-gray-400 text-sm leading-relaxed home-dark:text-home-muted'>Book any vehicle — from bikes to trucks. Trusted owners. Transparent pricing.</p>

            <div className='flex gap-4 mt-6'>
              {socialLinks.map(({ label, href, content }) => (
                <motion.a
                  key={label}
                  whileHover={{ y: -3 }}
                  href={href}
                  aria-label={label}
                  className="w-10 h-10 flex items-center justify-center rounded-full border border-white/20 hover:bg-white hover:text-black transition home-dark:border-home-line home-dark:hover:bg-home-accent home-dark:hover:text-home-on-accent home-dark:focus-visible:outline-2 home-dark:focus-visible:outline-offset-3 home-dark:focus-visible:outline-home-accent"
                >
                  {content}
                </motion.a>
              ))}
            </div>
          </div>


        </div>
        <div className='border-t border-white/10'>
        <div className='max-w-7xl mx-auto px-6 py-6 flex flex-col sm:flex-row justify-between items-center text-xs text-gray-500 gap-4 home-dark:text-home-muted'>
<p>© {new Date().getFullYear()} MOVEXA. All rights reserved.</p>
        </div>
   
        </div>
      </motion.div>
      
    </div>
  )
}

export default Footer
